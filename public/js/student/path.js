// «Мой путь»: интерактивный маршрут (HTML из библиотеки) и список тем (пройдено, сейчас, в планах).
import { $, esc } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { act } from '../core/ui.js';
import { fd } from '../domain/schedule.js';
import { S } from './state.js';
import { onFrame } from './bridge.js';

const EN = { done: 'Covered', now: 'Now', next: 'Coming up' };
let view = 'map';

function listHtml() {
  const r = S.cab.roadmap;
  if (!r.length) return '<p class="intro">Your teacher will add the topics you have covered and the ones planned next. They will appear here as a path.</p>';
  const done = r.filter(x => x.status === 'done').length;
  return `<div class="ls-h"><b>${done} of ${r.length}</b><span class="mut">topics covered</span><div class="pb"><i style="width:${Math.round(done / r.length * 100)}%"></i></div></div><ol class="path">` +
    r.map(x => `<li class="pt ${x.status}"><span class="pd"></span><div><b>${esc(x.title)}</b> <span class="chip2 ${x.status === 'done' ? 'ok' : ''}">${EN[x.status]}</span>${x.date ? `<div class="sm">${fd(x.date)}</div>` : ''}${x.note ? `<div class="sm">${esc(x.note)}</div>` : ''}</div></li>`).join('') + '</ol>';
}

export async function rPath() {
  const map = S.cab.roadmapHtml;
  if (!map) { $('#p-path').innerHTML = listHtml(); return; }
  $('#p-path').innerHTML = `<div class="seg2"><button class="${view === 'map' ? 'on' : ''}" ${act('pathView', 'map')}>Interactive map</button><button class="${view === 'list' ? 'on' : ''}" ${act('pathView', 'list')}>Topics list</button></div>` +
    (view === 'map' ? '<iframe id="pf" class="hframe" sandbox="allow-scripts allow-popups allow-forms" title="Learning path"></iframe>' : listHtml());
  if (view === 'map') {
    try { const { t } = await rpc('s.pageTicket', { tok: S.tok, path: true }); const f = $('#pf'); if (f) f.src = '/api/page?t=' + encodeURIComponent(t); }
    catch (e) { $('#p-path').insertAdjacentHTML('beforeend', '<p class="intro">The interactive map is not available right now.</p>'); }
  }
}
/** Интерактивный маршрут сообщает «готов» (WT.onPath), и мы отправляем ему статусы тем. */
onFrame('ready', (d, f) => { if (f.id === 'pf') f.contentWindow.postMessage({ wt: 1, type: 'path', topics: S.cab.roadmap.map(x => ({ title: x.title, status: x.status, note: x.note, date: x.date })) }, '*'); });
export const pathActions = { pathView: (el, v) => { view = v; rPath(); } };
