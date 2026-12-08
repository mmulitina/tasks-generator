// Операции ученика: доступ только по секретной ссылке (токену). Ученик видит и меняет только своё.
import { sha256, rid } from './crypto.js';
import { httpErr } from './http.js';
import { getSchema } from './ops-teacher.js';
import { cleanValues, visibleSchema, visibleValues } from '../public/js/domain/forms.js';
import { isId, str } from '../public/js/domain/validate.js';
import { cleanEntries, derive, mergeDict } from '../public/js/domain/dictionary.js';
import { computeXp } from '../public/js/domain/xp.js';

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
    const asgs = [], lessons = [], held = [], off = aids.length * 3;
    aids.forEach((aid, i) => { const [x, rv, sn] = vals.slice(i * 3, i * 3 + 3); if (x) asgs.push({ aid, D: x.D, review: rv || undefined, snap: sn || undefined }); });
    lids.forEach((id, i) => {
      const x = vals[off + i * 2], r = vals[off + i * 2 + 1];
      if (x && x.status === 'held') held.push({ title: x.title, date: x.date, status: x.status, xp: x.xp });
      if (x && x.published) lessons.push({ id, date: x.date, title: x.title, report: visibleValues(report, x.report), reflection: r ? r.answers : null });
    });
    const [td, sd, ask, ans] = await store.mget(['tdict:' + s.id, 'dict:' + s.id, 'ask:' + s.id, 'ans:' + s.id]);
    const titles = new Map(lessons.map(l => [l.id, l.title]));
    const dict = mergeDict((td && td.entries) || [], derive(asgs.map(a => ({ aid: a.aid, D: a.D })), lid => titles.get(lid) || ''), (sd && sd.entries) || []);
    const questions = ((ask && ask.items) || []).map(q => Object.assign({}, q, { answer: (ans || {})[q.id] || null }));
    const cids = (s.courses || []).slice(0, 30), cs = (await store.mget(cids.map(c => 'course:' + c))).filter(Boolean);
    const libIds = [...new Set(cs.flatMap(c => c.modules.flatMap(m => m.items.map(i => i.libId))))];
    const meta = new Map((await store.mget(libIds.map(i => 'libm:' + i))).filter(Boolean).map(x => [x.id, x]));
    const courses = cs.map(c => ({ id: c.id, title: c.title, description: c.description, level: c.level, modules: c.modules.map(m => ({ id: m.id, title: m.title, items: m.items.map(i => ({ id: i.id, libId: i.libId, title: (meta.get(i.libId) || {}).title || '', kind: (meta.get(i.libId) || {}).kind || '' })) })) }));
    const p = (s.packs || [])[(s.packs || []).length - 1];
    const sub = p && asgs.some(a => a.D && a.D.showSub) ? { left: p.size - p.lessons.length, size: p.size, exp: p.exp || '' } : null;
    return {
      name: s.name, sub, asgs, lessons, dict, questions, roadmap: s.roadmap || [], roadmapHtml: !!s.roadmapLib, courses, xp: computeXp({ lessons: held, asgs, adj: s.xpAdj || [] }),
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
    if (a.D.kind === 'html') throw httpErr(400, 'bad snapshot');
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
  },
  /** Свои слова ученика: сохраняется весь список личных слов. */
  async 's.dictSave'(ctx, b) {
    const s = await byToken(ctx, b.tok);
    const entries = cleanEntries(b.entries, 'student', 300);
    await ctx.store.put('dict:' + s.id, { entries });
    return { ok: true, entries };
  },

  /** Вопрос преподавателю (из задания или из кабинета). */
  async 's.ask'(ctx, b) {
    const { store, now } = ctx, s = await byToken(ctx, b.tok);
    const text = str(b.text, 1000).trim();
    if (!text) throw httpErr(400, 'Введите вопрос');
    if (!(await store.hit('rl:ask:' + s.id, 20, 86400))) throw httpErr(429, 'Слишком много вопросов за сутки');
    const cur = (await store.get('ask:' + s.id)) || { items: [] };
    const q = { id: rid('q'), at: now(), aid: isId(b.aid) ? b.aid : '', ctx: str(b.ctx, 160), text };
    cur.items = [...cur.items, q].slice(-200);
    await store.put('ask:' + s.id, cur);
    return { ok: true, q: Object.assign({ answer: null }, q) };
  },

  /** Результат HTML-упражнения (его отправляет WT.report внутри упражнения). */
  async 's.htmlResult'(ctx, b) {
    const { store, now } = ctx, s = await byToken(ctx, b.tok);
    if (!isId(b.aid)) throw httpErr(400, 'bad id');
    const a = await store.get('asg:' + b.aid);
    if (!a || a.sid !== s.id || a.D.kind !== 'html') throw httpErr(404, 'not found');
    if (!(await store.hit('rl:html:' + s.id, 80, 86400))) throw httpErr(429, 'Слишком много результатов за сутки');
    const r = b.result || {}, max = Math.min(1e4, Math.max(0, Number(r.max) || 0)), score = Math.min(max, Math.max(0, Number(r.score) || 0));
    const snap = (await store.get('snap:' + b.aid)) || { upd: 0, kind: 'html', results: [] };
    snap.results = [...snap.results, { at: now(), score, max, ms: Math.min(1e7, Math.max(0, Number(r.ms) || 0)), detail: str(r.detail, 500) }].slice(-30);
    snap.upd = now();
    await store.put('snap:' + b.aid, snap);
    return { ok: true, snap };
  },

  /** Билет на 15 минут для показа HTML-упражнения в iframe. */
  async 's.pageTicket'(ctx, b) {
    const { store } = ctx, s = await byToken(ctx, b.tok);
    let libId;
    if (b.path) { if (!s.roadmapLib) throw httpErr(404, 'not found'); libId = s.roadmapLib; } // интерактивный маршрут
    else {
      if (!isId(b.aid)) throw httpErr(400, 'bad id');
      const a = await store.get('asg:' + b.aid);
      if (!a || a.sid !== s.id || a.D.kind !== 'html') throw httpErr(404, 'not found');
      libId = a.D.libId;
    }
    const t = rid('x', 18);
    await store.put('tix:' + sha256(t), { libId }, 900);
    return { t };
  }
};
