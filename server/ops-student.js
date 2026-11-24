// Операции ученика: доступ только по секретной ссылке (токену). Ученик видит и меняет только своё.
import { sha256 } from './crypto.js';
import { httpErr } from './http.js';
import { getSchema } from './ops-teacher.js';
import { cleanValues, visibleSchema, visibleValues } from '../public/js/domain/forms.js';
import { isId } from '../public/js/domain/validate.js';

const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;

async function byToken(ctx, tok) {
  const { store, ipHash } = ctx;
  if (!TOKEN_RE.test(String(tok || ''))) throw httpErr(404, 'not found');
  const id = await store.getRaw('tok:' + sha256(tok));
  if (!id) {
    // защита от подбора ссылок
    if (!(await store.hit('rl:tok:' + ipHash, 30, 900))) throw httpErr(429, 'Слишком много попыток');
    throw httpErr(404, 'not found');
  }
  const s = await store.get('stu:' + id);
  if (!s || s.archived) throw httpErr(404, 'not found');
  return s;
}

export const studentOps = {
  async 's.cab'(ctx, b) {
    const { store } = ctx;
    const s = await byToken(ctx, b.tok);
    const [aids, lids, fields, report, reflect] = await Promise.all([
      store.smembers('aids:' + s.id), store.smembers('lids:' + s.id), getSchema(store, 'fields'), getSchema(store, 'report'), getSchema(store, 'reflect')]);
    const vals = await store.mget([...aids.flatMap(a => ['asg:' + a, 'rev:' + a, 'snap:' + a]), ...lids.flatMap(l => ['les:' + l, 'refl:' + l])]);
    const asgs = [], lessons = [], off = aids.length * 3;
    aids.forEach((aid, i) => { const [x, rv, sn] = vals.slice(i * 3, i * 3 + 3); if (x) asgs.push({ aid, D: x.D, review: rv || undefined, snap: sn || undefined }); });
    lids.forEach((id, i) => {
      const x = vals[off + i * 2], r = vals[off + i * 2 + 1];
      if (x && x.published) lessons.push({ id, date: x.date, title: x.title, report: visibleValues(report, x.report), reflection: r ? r.answers : null });
    });
    const p = (s.packs || [])[(s.packs || []).length - 1];
    const sub = p && asgs.some(a => a.D && a.D.showSub) ? { left: p.size - p.lessons.length, size: p.size, exp: p.exp || '' } : null;
    return {
      name: s.name, sub, asgs, lessons,
      profile: { schema: visibleSchema(fields), values: visibleValues(fields, s.fields) },
      reportSchema: visibleSchema(report), reflectSchema: visibleSchema(reflect)
    };
  },

  async 's.save'(ctx, b) {
    const { store } = ctx;
    const s = await byToken(ctx, b.tok);
    if (!isId(b.aid)) throw httpErr(400, 'bad id');
    const a = await store.get('asg:' + b.aid);
    if (!a || a.sid !== s.id) throw httpErr(404, 'not found');
    const snap = b.snap;
    if (!snap || !Array.isArray(snap.p) || snap.p.length !== 3 || JSON.stringify(snap).length > 400000) throw httpErr(400, 'bad snapshot');
    const old = await store.get('snap:' + b.aid);
    if (old && (old.upd || 0) > (snap.upd || 0)) return { ok: true, stale: true };
    await store.put('snap:' + b.aid, snap);
    return { ok: true };
  },

  /** Мини-рефлексия ученика после урока: ответы на вопросы из схемы «reflect». */
  async 's.reflect'(ctx, b) {
    const { store, now } = ctx;
    const s = await byToken(ctx, b.tok);
    if (!isId(b.lid)) throw httpErr(400, 'bad id');
    const les = await store.get('les:' + b.lid);
    if (!les || les.sid !== s.id || !les.published) throw httpErr(404, 'not found');
    const answers = cleanValues(visibleSchema(await getSchema(store, 'reflect')), b.answers);
    await store.put('refl:' + b.lid, { answers, at: now() });
    return { ok: true, answers };
  }
};
