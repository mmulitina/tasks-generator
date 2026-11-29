// @ts-check
// Подсчёт результатов практики с учётом проверки преподавателя. Чистые функции, покрыты тестами.
import { isManual, promptFor } from './tasks.js';

export const pc = (a, b) => (b ? Math.round((a / b) * 100) : 0);

/**
 * Статистика k-й практики.
 * @param {any} D задание (слова, review и т.д.)  @param {any} A состояние ученика {p:[…]}  @param {number} k номер практики 0..2
 */
export function pst(D, A, k) {
  const p = A.p[k];
  if (!p) return null;
  const rv = D.review || {}, ov = rv.a || {}, mk = rv.m || {};
  const log = p.log.map(l => Object.assign({}, l, { o0: l.ok, ok: l.ok || !!ov[k + ':' + l.qx] }));
  const tot = log.length, ok = log.filter(l => l.ok).length, ms = log.reduce((s, l) => s + l.ms, 0);
  const ws = {}, ty = {};
  log.forEach(l => {
    const w = D.words[l.i].w, a = (ws[w] = ws[w] || [0, 0]), b = (ty[l.t] = ty[l.t] || [0, 0]);
    a[0] += l.ok ? 1 : 0; a[1]++; b[0] += l.ok ? 1 : 0; b[1]++;
  });
  const man = p.q.map((q, x) => (isManual(q.t) ? { t: q.t, x, p: promptFor(D.words, q), a: (p.man || {})[x] || '', r: mk[k + ':' + x] || null } : null)).filter(Boolean);
  const rs = man.filter(m => m.r && m.r.k);
  const score = rs.length ? Math.round((rs.reduce((s, m) => s + ({ ok: 1, half: 0.5, bad: 0 }[m.r.k] || 0), 0) / rs.length) * 100) : null;
  return { k, log, tot, ok, acc: pc(ok, tot), ms, ws, ty, man, score, fin: p.fin, start: p.t, n: p.q.length, done: p.q.filter(q => q.st).length, c: (rv.c || {})[k] || '' };
}

/** Краткие записи о завершённых практиках: из них строится кабинет и динамика. */
export function summs(D, A) {
  if (D.kind === 'html') return htmlSummary(D, A);
  const r = [];
  [0, 1, 2].forEach(k => {
    const s = pst(D, A, k);
    if (s && s.fin) r.push({ key: D.aid + ':' + k, aid: D.aid, k, title: D.title, date: D.date, fin: s.fin, acc: s.acc, ok: s.ok, tot: s.tot, ms: s.ms, ws: s.ws, ty: s.ty, score: s.score, c: s.c });
  });
  return r;
}

/** HTML-упражнения: каждая попытка с баллом (score из max) становится записью в статистике; ручной балл преподавателя тоже. */
export function htmlSummary(D, A) {
  const out = [], rs = (A && A.results) || [];
  const row = (key, at, score, max, ms) => ({ key, aid: D.aid, k: 3, kind: 'html', title: D.title, date: D.date, fin: at, acc: pc(score, max), ok: score, tot: max, ms: ms || 0, ws: {}, ty: { html: [score, max] }, score: null, c: '' });
  rs.forEach((r, i) => { if (r.max > 0) out.push(row(D.aid + ':h' + i, r.at, r.score, r.max, r.ms)); });
  const h = D.review && D.review.h;
  if (h && h.max > 0) out.push(row(D.aid + ':hm', h.at || 0, h.score, h.max, 0));
  return out;
}
