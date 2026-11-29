// Общее состояние кабинета преподавателя.
import { ld, toast } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { summs } from '../domain/stats.js';

export const S = {
  data: { fields: [], report: [], reflect: [], students: {} },
  v: { page: 'list' },           // page: list | stu | settings;  tab: ov | profile | lessons | sub | asg | new | rev | rep
  dr: ld('wt3:drafts') || {},    // черновики формы «Новое задание» (только в этом браузере)
  render: () => {}, login: () => {}
};
export const stu = () => S.data.students[S.v.sid];
export const curPack = s => s.packs[s.packs.length - 1] || null;
export const left = p => (p ? p.size - p.lessons.length : null);
/** Ссылки строятся от PUBLIC_BASE_URL (если задан) или от адреса, по которому открыт кабинет. */
export const linkS = s => (S.data.baseUrl || location.origin) + '/s/' + s.token;
export const linkA = (s, aid) => linkS(s) + '/a/' + aid;
export const rvD = a => Object.assign({}, a.D, { review: a.review || {} });
export const sessionsOf = s => { const r = []; Object.values(s.asg).forEach(a => { if (a.snap) r.push(...summs(rvD(a), a.snap)); }); return r; };

export function copy(text) {
  (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Ссылка скопирована')).catch(() => prompt('Скопируйте ссылку:', text));
}
/** Выполняет запрос; при потере сессии показывает вход, при ошибке сообщает. */
export async function call(op, data, keep) {
  try { return await rpc(op, data, keep); }
  catch (e) { if (e.status === 401) S.login(); else toast('Ошибка: ' + e.message); throw e; }
}
export async function refresh() { S.data = await call('t.load'); S.render(); }

const timers = {};
/** Откладывает сохранение, пока преподаватель печатает. */
export function later(key, fn, ms = 600) { clearTimeout(timers[key]); timers[key] = setTimeout(fn, ms); }
