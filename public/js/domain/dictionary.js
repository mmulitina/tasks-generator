// @ts-check
// Личный словарь ученика: слова из лексических домашних заданий + слова, которые добавляет преподаватель или сам ученик.
import { str, isId } from './validate.js';

export const dKey = w => String(w || '').trim().toLowerCase();

export function cleanEntries(list, src, max = 500) {
  const seen = new Set(), out = [];
  for (const e of (Array.isArray(list) ? list : []).slice(0, max)) {
    const w = str(e && e.w, 80).trim(), t = str(e && e.t, 120).trim();
    if (!w || !t || seen.has(dKey(w))) continue;
    seen.add(dKey(w));
    out.push({ id: isId(e.id) ? e.id : 'd' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36), w, t, e: str(e.e, 300).trim(), tag: str(e.tag, 40).trim(), lt: str(e.lt, 120), ld: /^\d{4}-\d{2}-\d{2}$/.test(e.ld || '') ? e.ld : '', src, at: Number(e.at) || Date.now() });
  }
  return out;
}

/**
 * Слова из заданий, помеченных «добавлять в словарь».
 * @param {{aid:string, D:any}[]} asgs  @param {(lid:string)=>string} [lessonTitle] название урока по его id
 */
export function derive(asgs, lessonTitle = () => '') {
  const out = [];
  for (const { aid, D } of asgs) {
    if (!D || D.kind === 'html' || !D.toDict) continue;
    D.words.forEach((w, i) => out.push({ id: 'hw_' + aid + '_' + i, w: w.w, t: w.t, e: w.e || '', tag: D.topic || D.title || '', lt: (D.lid && lessonTitle(D.lid)) || D.title || '', ld: D.date || '', src: 'hw', at: 0 }));
  }
  return out;
}

/** Объединяет источники; при совпадении слова приоритет: преподаватель, задания, ученик. */
export function mergeDict(teacher, derived, student) {
  const map = new Map();
  for (const e of [...teacher, ...derived, ...student]) if (!map.has(dKey(e.w))) map.set(dKey(e.w), e);
  return [...map.values()];
}
