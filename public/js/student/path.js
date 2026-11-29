// «Мой путь»: пройденные, текущие и запланированные темы.
import { $, esc } from '../core/util.js';
import { ROAD_STATUS } from '../domain/roadmap.js';
import { fd } from '../domain/schedule.js';
import { S } from './state.js';

const EN = { done: 'Covered', now: 'Now', next: 'Coming up' };
export function rPath() {
  const r = S.cab.roadmap;
  if (!r.length) { $('#p-path').innerHTML = '<p class="intro">Your teacher will add the topics you have covered and the ones planned next. They will appear here as a path.</p>'; return; }
  const total = r.length, done = r.filter(x => x.status === 'done').length;
  $('#p-path').innerHTML = `<div class="ls-h"><b>${done} of ${total}</b><span class="mut">topics covered</span><div class="pb"><i style="width:${Math.round(done / total * 100)}%"></i></div></div><ol class="path">` +
    r.map(x => `<li class="pt ${x.status}"><span class="pd"></span><div><b>${esc(x.title)}</b> <span class="chip2 ${x.status === 'done' ? 'ok' : ''}">${EN[x.status]}</span>${x.date ? `<div class="sm">${fd(x.date)}</div>` : ''}${x.note ? `<div class="sm">${esc(x.note)}</div>` : ''}</div></li>`).join('') + '</ol>';
}
export { ROAD_STATUS };
