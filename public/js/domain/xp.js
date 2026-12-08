// @ts-check
// Очки навыков (XP): говорение, письмо, чтение, аудирование, беглость, точность, грамматика, лексика.
// XP не хранится готовой суммой: он собирается из проведённых уроков, выполненных заданий и ручных начислений.
import { pst, pc } from './stats.js';

export const METRICS = [
  { id: 'speaking', ru: 'Говорение', en: 'Speaking', group: 'skills' }, { id: 'writing', ru: 'Письмо', en: 'Writing', group: 'skills' },
  { id: 'reading', ru: 'Чтение', en: 'Reading', group: 'skills' }, { id: 'listening', ru: 'Аудирование', en: 'Listening', group: 'skills' },
  { id: 'fluency', ru: 'Беглость', en: 'Fluency', group: 'quality' }, { id: 'accuracy', ru: 'Точность', en: 'Accuracy', group: 'quality' },
  { id: 'grammar', ru: 'Грамматика', en: 'Grammar', group: 'knowledge' }, { id: 'vocabulary', ru: 'Лексика', en: 'Vocabulary', group: 'knowledge' }
];
export const XP_GROUPS = [
  { id: 'skills', ru: 'Навыки', en: 'Skills' }, { id: 'quality', ru: 'Качество речи', en: 'Speech quality' }, { id: 'knowledge', ru: 'Знания', en: 'Knowledge' }
];
export const XP_PER_LEVEL = 100;
export const PASS_DEFAULT = 60; // процент, с которого выполнение считается успешным
export const metricIds = METRICS.map(m => m.id);
export const metricName = (id, lang = 'ru') => { const m = METRICS.find(x => x.id === id); return m ? m[lang] : id; };

/** Только известные навыки, целые положительные числа не больше 1000. */
export function cleanXp(x, allowNegative = false) {
  const out = {};
  for (const id of metricIds) {
    const n = Math.round(Number(x && x[id]));
    if (Number.isFinite(n) && (allowNegative ? n !== 0 : n > 0)) out[id] = Math.max(allowNegative ? -1000 : 0, Math.min(1000, n));
  }
  return out;
}
/** «speaking=10, grammar=5» → {speaking: 10, grammar: 5} (для метатега wt:xp и md-пакетов). */
export function parseXpString(s) {
  const o = {};
  String(s || '').split(/[,;]/).forEach(p => { const m = p.trim().match(/^([a-z]+)\s*[=:]\s*(\d+)$/i); if (m) o[m[1].toLowerCase()] = Number(m[2]); });
  return cleanXp(o);
}
export const xpTotal = xp => Object.values(xp || {}).reduce((a, b) => a + b, 0);
export const xpText = (xp, lang = 'ru') => Object.entries(xp || {}).map(([k, v]) => `${metricName(k, lang)} ${v > 0 ? '+' : ''}${v}`).join(', ');
export function levelInfo(v) { const n = Math.max(0, v); return { level: Math.floor(n / XP_PER_LEVEL) + 1, into: n % XP_PER_LEVEL, need: XP_PER_LEVEL }; }

/**
 * XP за выполнение задания (null, пока оно не выполнено успешно).
 * HTML-упражнение: полная сумма, если лучший результат (свой или поставленный преподавателем) не ниже порога.
 * Слова: треть суммы за каждую практику с точностью не ниже порога.
 */
export function assignmentXp(D, snap, review) {
  const xp = (D && D.xp) || {};
  if (!xpTotal(xp)) return null;
  const pass = D.pass || PASS_DEFAULT;
  if (D.kind === 'html') {
    const rs = ((snap && snap.results) || []).filter(r => r.max > 0), accs = rs.map(r => pc(r.score, r.max));
    const h = review && review.h;
    if (h && h.max > 0) accs.push(pc(h.score, h.max));
    if (!accs.length || Math.max(...accs) < pass) return null;
    return { xp: Object.assign({}, xp), at: Math.max(0, ...rs.map(r => r.at || 0), (h && h.at) || 0), partial: false };
  }
  if (!snap || !Array.isArray(snap.p)) return null;
  let n = 0, at = 0;
  for (let k = 0; k < 3; k++) { const st = pst(Object.assign({}, D, { review }), snap, k); if (st && st.fin && st.acc >= pass) { n++; at = Math.max(at, st.fin); } }
  if (!n) return null;
  const out = {};
  for (const [m, v] of Object.entries(xp)) { const x = Math.round(v * n / 3); if (x > 0) out[m] = x; }
  return xpTotal(out) ? { xp: out, at, partial: n < 3 } : null;
}

/**
 * Итоги XP и журнал начислений.
 * @param {{lessons?:any[], asgs?:any[], adj?:any[]}} src  lessons: {title,date,status,xp}; asgs: {D,snap,review}; adj: {date,reason,xp}
 */
export function computeXp({ lessons = [], asgs = [], adj = [] }) {
  const totals = Object.fromEntries(metricIds.map(id => [id, 0]));
  const log = [];
  const add = (src, title, date, at, xp, extra = {}) => { for (const [k, v] of Object.entries(xp)) if (k in totals) totals[k] += v; log.push(Object.assign({ src, title, date, at, xp }, extra)); };
  for (const l of lessons) { const xp = cleanXp(l.xp); if (l.status === 'held' && xpTotal(xp)) add('lesson', l.title || 'Lesson', l.date, Date.parse((l.date || '1970-01-01') + 'T12:00:00'), xp); }
  for (const a of asgs) { const r = assignmentXp(a.D, a.snap, a.review); if (r) add('asg', a.D.title || 'Assignment', a.D.date, r.at, r.xp, { role: a.D.role || '', partial: r.partial }); }
  for (const e of adj) { const xp = cleanXp(e.xp, true); if (Object.keys(xp).length) add('adj', e.reason || 'Bonus', e.date, Date.parse((e.date || '1970-01-01') + 'T12:00:00'), xp, { id: e.id }); }
  for (const k of Object.keys(totals)) totals[k] = Math.max(0, totals[k]);
  log.sort((a, b) => b.at - a.at);
  return { totals, log };
}
