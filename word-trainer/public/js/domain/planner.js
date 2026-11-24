// @ts-check
// Составление мини-практики. Слова, в которых ученик ошибался раньше, получают больше заданий.
import { STAGES, LEVELS } from './constants.js';
import { byId } from './tasks.js';
import { pst } from './stats.js';

const shuffle = (a, rand) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Индексы слов, которые стоит повторить: ошибки в прошлых практиках этого задания и низкая точность в истории ученика. */
export function weakSet(D, A, k, sessions = {}) {
  const s = new Set();
  for (let j = 0; j < k; j++) {
    const st = A.p[j] && pst(D, A, j);
    if (st) Object.entries(st.ws).forEach(([w, [o, n]]) => { if (o < n) { const i = D.words.findIndex(x => x.w === w); if (i >= 0) s.add(i); } });
  }
  const wa = {};
  Object.values(sessions).forEach(x => Object.entries(x.ws || {}).forEach(([w, [o, n]]) => { const a = (wa[w] = wa[w] || [0, 0]); a[0] += o; a[1] += n; }));
  D.words.forEach((w, i) => { const a = wa[w.w]; if (a && a[0] / a[1] < 0.6) s.add(i); });
  return s;
}

/**
 * @param {{k:number, words:any[], types:string[], custom?:string[], level?:string, nw?:number, weak?:Set<number>, rand?:()=>number}} o
 * @returns {any[]} очередь заданий [{t, i?, g?, p?, st?}]
 */
export function makeQueue({ k, words, types, custom = [], level = 'mid', nw = 5, weak = new Set(), rand = Math.random }) {
  const L = LEVELS[level] || LEVELS.mid, stage = STAGES[k];
  const has = t => types.includes(t);
  let av = stage.types.filter(t => has(t) && t !== 'cu');
  if (custom.length && stage.types.includes('cu')) av.push('cu');
  if (!av.length) av = types.slice();
  const ids = words.map((_, i) => i).sort((a, b) => (Number(weak.has(b)) - Number(weak.has(a))) || rand() - 0.5);
  const kind = t => (byId[t] ? byId[t].kind : '');
  const wordTasks = av.filter(t => kind(t) === 'word');
  const cap = Math.min(12, Math.max(6, words.length));
  const eligible = (t, i) => !byId[t].eligible || byId[t].eligible(words[i]);
  let q = [], r = 0;

  av.filter(t => kind(t) === 'pairs').forEach(t => {
    const g = ids.slice(0, Math.min(ids.length, L.mp * 2));
    for (let s = 0; s < g.length; s += L.mp) { const gg = g.slice(s, s + L.mp); if (gg.length > 1) q.push({ t, g: gg }); }
  });
  const want = [];
  ids.forEach(i => { want.push(i); if (weak.has(i)) want.push(i); });
  for (const i of want) {
    if (q.length >= cap || !wordTasks.length) break;
    const o = wordTasks.filter(t => eligible(t, i) && !q.some(x => x.i === i && x.t === t));
    if (o.length) q.push({ i, t: o[r++ % o.length] });
  }
  q = shuffle(q, rand);

  const m = [];
  av.forEach(t => {
    if (kind(t) === 'wordText') ids.slice(0, Math.min(nw, byId[t].max || nw)).forEach(i => m.push({ i, t }));
    if (kind(t) === 'wordsText') m.push({ t, g: ids.slice(0, L.st) });
    if (kind(t) === 'custom') custom.forEach(p => m.push({ t, p }));
  });
  return q.concat(m);
}
