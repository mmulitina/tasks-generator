// Единый серверный обработчик: POST /api/rpc  { op: "...", ... }
// Данные хранятся в Upstash Redis (Vercel Marketplace). Личных данных не храним: только имена/псевдонимы.
const { Redis } = require('@upstash/redis');
const crypto = require('crypto');

const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const redis = url && token ? new Redis({ url, token }) : null;

const ID = /^[A-Za-z0-9_-]{8,64}$/;
const err = (status, message) => Object.assign(new Error(message), { status });
const rid = p => p + crypto.randomBytes(12).toString('base64url');
const secret = () => process.env.SESSION_SECRET || process.env.TEACHER_PASSWORD || '';
const sign = v => crypto.createHmac('sha256', secret()).update(v).digest('base64url');
const str = (x, n) => String(x == null ? '' : x).slice(0, n);

function authed(req) {
  const c = (req.headers.cookie || '').split(/;\s*/).find(x => x.startsWith('wt_t='));
  if (!c || !secret()) return false;
  const [exp, sig] = c.slice(5).split('.');
  if (!exp || !sig || Date.now() > Number(exp)) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const need = id => { if (!ID.test(String(id || ''))) throw err(400, 'bad id'); return id; };

// загрузить задания ученика (D, проверка, результаты) одним запросом
async function loadAsgs(sid) {
  const aids = await redis.smembers('aids:' + sid);
  if (!aids.length) return [];
  const vals = await redis.mget(...aids.map(a => 'asg:' + a), ...aids.map(a => 'rev:' + a), ...aids.map(a => 'snap:' + a));
  const n = aids.length, out = [];
  aids.forEach((aid, i) => {
    if (!vals[i]) return;
    out.push({ aid, D: vals[i].D, created: vals[i].created, review: vals[n + i] || undefined, snap: vals[2 * n + i] || undefined });
  });
  return out;
}

const H = {
  async 't.login'(b, req, res) {
    const pw = process.env.TEACHER_PASSWORD;
    if (!pw) throw err(500, 'TEACHER_PASSWORD is not set');
    const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
    const k = 'rl:' + crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
    const n = await redis.incr(k);
    if (n === 1) await redis.expire(k, 900);
    if (n > 10) throw err(429, 'Слишком много попыток. Попробуйте позже.');
    const h = s => crypto.createHash('sha256').update(String(s || '')).digest();
    if (!crypto.timingSafeEqual(h(b.password), h(pw))) throw err(401, 'Неверный пароль');
    const exp = String(Date.now() + 30 * 864e5);
    res.setHeader('Set-Cookie', `wt_t=${exp}.${sign(exp)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${30 * 86400}`);
    return { ok: true };
  },
  async 't.me'() { return { ok: true }; },

  async 't.load'() {
    const sids = await redis.smembers('students');
    const out = {};
    await Promise.all(sids.map(async sid => {
      const s = await redis.get('stu:' + sid);
      if (!s) return;
      const asg = {};
      (await loadAsgs(sid)).forEach(a => { asg[a.aid] = { D: a.D, created: a.created, review: a.review, snap: a.snap }; });
      out[sid] = Object.assign({}, s, { asg });
    }));
    return { students: out };
  },

  async 't.addStudent'(b) {
    const name = str(b.name, 60).trim();
    if (!name) throw err(400, 'name');
    const s = { id: rid('s'), name, notes: '', packs: [], created: Date.now() };
    await redis.set('stu:' + s.id, s);
    await redis.sadd('students', s.id);
    return { s };
  },

  // сохраняем только то, чем владеет преподаватель: имя, заметки, абонементы, проверки
  async 't.sync'(b) {
    const st = b.students || {};
    await Promise.all(Object.keys(st).map(async sid => {
      need(sid);
      const x = st[sid];
      if (!(await redis.get('stu:' + sid))) return;
      await redis.set('stu:' + sid, {
        id: sid, name: str(x.name, 60), notes: str(x.notes, 5000),
        packs: Array.isArray(x.packs) ? x.packs.slice(-50) : [], created: Number(x.created) || Date.now()
      });
      const rv = x.reviews || {};
      await Promise.all(Object.keys(rv).map(aid => redis.set('rev:' + need(aid), rv[aid])));
    }));
    return { ok: true };
  },

  async 't.saveAsg'(b) {
    need(b.sid); need(b.D && b.D.aid);
    if (!(await redis.get('stu:' + b.sid))) throw err(404, 'student');
    if (JSON.stringify(b.D).length > 200000) throw err(413, 'too large');
    await redis.set('asg:' + b.D.aid, { D: b.D, created: Number(b.created) || Date.now(), sid: b.sid });
    await redis.sadd('aids:' + b.sid, b.D.aid);
    return { ok: true };
  },

  async 't.delAsg'(b) {
    need(b.sid); need(b.aid);
    await redis.del('asg:' + b.aid, 'rev:' + b.aid, 'snap:' + b.aid);
    await redis.srem('aids:' + b.sid, b.aid);
    return { ok: true };
  },

  async 't.delStudent'(b) {
    need(b.sid);
    const aids = await redis.smembers('aids:' + b.sid);
    for (const a of aids) await redis.del('asg:' + a, 'rev:' + a, 'snap:' + a);
    await redis.del('aids:' + b.sid, 'stu:' + b.sid);
    await redis.srem('students', b.sid);
    return { ok: true };
  },

  // ----- ученик: доступ по секретной ссылке -----
  async 's.cab'(b) {
    need(b.sid);
    const s = await redis.get('stu:' + b.sid);
    if (!s) throw err(404, 'not found');
    const asgs = await loadAsgs(b.sid);
    const p = (s.packs || [])[(s.packs || []).length - 1];
    const sub = p && asgs.some(a => a.D && a.D.showSub) ? { left: p.size - p.lessons.length, size: p.size, exp: p.exp || '' } : null;
    return { name: s.name, sub, asgs };
  },

  async 's.save'(b) {
    need(b.sid); need(b.aid);
    const a = await redis.get('asg:' + b.aid);
    if (!a || a.sid !== b.sid) throw err(404, 'not found');
    const snap = b.snap;
    if (!snap || !Array.isArray(snap.p) || JSON.stringify(snap).length > 400000) throw err(400, 'bad snapshot');
    const old = await redis.get('snap:' + b.aid);
    if (old && (old.upd || 0) > (snap.upd || 0)) return { ok: true, stale: true };
    await redis.set('snap:' + b.aid, snap);
    return { ok: true };
  }
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  if (!redis) return res.status(500).json({ error: 'База данных не подключена (см. README)' });
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const h = H[b.op];
  if (!h) return res.status(400).json({ error: 'unknown op' });
  if (b.op.startsWith('t.') && b.op !== 't.login' && !authed(req)) return res.status(401).json({ error: 'auth' });
  try {
    const r = await h(b, req, res);
    res.status(200).json(r || { ok: true });
  } catch (e) {
    if (!e.status) console.error(e);
    res.status(e.status || 500).json({ error: e.status ? e.message : 'server error' });
  }
};
