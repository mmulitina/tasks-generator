// Общее состояние страницы ученика и сохранение прогресса на сервере.
import { $, ld, sv } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { summs } from '../domain/stats.js';

export const S = {
  tok: '', aid: '', mode: '', cab: null,
  D: null, W: [], X: [], LV: null, A: null, C: { sessions: {} },
  tab: '', view: 'home', cur: 0, queue: [], qi: 0, lock: false, t0: 0, ci: 0,
  show: t => {}, render: () => {}
};

let pt = null, dirty = false;
export const badge = t => { const e = $('#sv'); if (e) e.textContent = t; };

/** Отправляет прогресс на сервер. При потере связи повторяет попытку; копия всегда есть в браузере. */
export async function flush(keep = false) {
  if (!dirty) return;
  dirty = false;
  try { await rpc('s.save', { tok: S.tok, aid: S.aid, snap: S.A }, keep); badge('Saved ✓'); }
  catch (e) {
    if (e.status && e.status < 500) { badge('Could not save'); return; }
    dirty = true; badge('Offline: will retry'); setTimeout(flush, 6000);
  }
}
export function save() {
  S.A.upd = Date.now();
  sv('wt3:a:' + S.aid, S.A);
  dirty = true; badge('Saving…'); clearTimeout(pt); pt = setTimeout(flush, 800);
}
export const syncSessions = () => summs(S.D, S.A).forEach(s => { S.C.sessions[s.key] = s; });
export const localCopy = () => ld('wt3:a:' + S.aid);

/** Записывает ответ на автопроверяемое задание. */
export function recordAnswer(q, ok, given, right, near) {
  if (S.lock) return;
  S.lock = true;
  S.queue[S.qi].st = ok ? 'ok' : 'bad';
  S.A.p[S.cur].log.push({ qx: S.qi, i: q.i, t: q.t, ok, given, ms: Date.now() - S.t0, near });
  save();
  $('#fb').innerHTML = ok ? '<span class="g">Correct!</span>' : '<span class="r">Correct answer: ' + String(right).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) + '</span>';
  const n = $('#nx'); n.style.display = ''; n.focus();
}
