// @ts-check
// Даты и расписание интервальных повторений.
import { DEFAULT_PLAN } from './constants.js';

export const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const addDays = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
export const dayDiff = (a, b) => Math.round((new Date(b + 'T12:00:00').getTime() - new Date(a + 'T12:00:00').getTime()) / 864e5);
export const fd = d => (d ? d.split('-').reverse().join('.') : '');

/** Рекомендованная дата k-й практики (k = 0, 1, 2). */
export const recDate = (D, k) => addDays(D.date || today(), (D.plan || DEFAULT_PLAN)[k]);

/** Подпись «через 2 дня / сегодня / 3 дня назад» (по-английски, для ученика). */
export function relLabel(diff) {
  if (diff === 0) return 'today';
  const n = Math.abs(diff), s = n > 1 ? 's' : '';
  return diff > 0 ? `in ${n} day${s}` : `${n} day${s} ago`;
}
