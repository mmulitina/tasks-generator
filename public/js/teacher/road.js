// Маршрут обучения ученика: пройденные, текущие и запланированные темы (ученик видит его в своём кабинете).
import { $, $$, esc, toast } from '../core/util.js';
import { act } from '../core/ui.js';
import { S, stu, call } from './state.js';
import { ROAD_STATUS } from '../domain/roadmap.js';

let rows = [];
const rowHtml = (x, i) => `<div class="sdef road" data-id="${esc(x.id || '')}"><input type="text" data-p="title" value="${esc(x.title)}" placeholder="Тема" aria-label="Тема"><select data-p="status" aria-label="Статус">${Object.entries(ROAD_STATUS).map(([k, v]) => `<option value="${k}" ${x.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select><input type="text" data-p="note" value="${esc(x.note || '')}" placeholder="Комментарий" aria-label="Комментарий"><input type="date" data-p="date" value="${esc(x.date || '')}" aria-label="Дата"><span><button class="l" ${act('rdMove', i, -1)} aria-label="Выше">↑</button><button class="l" ${act('rdMove', i, 1)} aria-label="Ниже">↓</button><button class="l" ${act('rdDel', i)} aria-label="Удалить">✕</button></span></div>`;
function collect() { rows = $$('#rdrows .road').map(r => { const g = p => r.querySelector(`[data-p="${p}"]`).value; return { id: r.dataset.id || undefined, title: g('title'), status: g('status'), note: g('note'), date: g('date') }; }); }
const draw = () => { $('#rdrows').innerHTML = rows.map(rowHtml).join('') || '<p class="hint">Тем пока нет.</p>'; };

export function tRoad() {
  rows = JSON.parse(JSON.stringify(stu().roadmap || []));
  $('#tb').innerHTML = `<section><h2>Маршрут обучения</h2><p class="hint">Ученик видит этот список в кабинете как «My path»: что уже пройдено, что идёт сейчас и что запланировано. Порядок задаёте вы.</p><div id="rdrows"></div>
  <div class="acts"><button ${act('rdAdd')}>+ Добавить тему</button><button class="p" ${act('rdSave')}>Сохранить</button></div></section>`;
  draw();
}
export const roadActions = {
  rdAdd: () => { collect(); rows.push({ title: '', status: 'next' }); draw(); },
  rdDel: (el, i) => { collect(); rows.splice(i, 1); draw(); },
  rdMove: (el, i, d) => { collect(); const j = i + d; if (j >= 0 && j < rows.length) { [rows[i], rows[j]] = [rows[j], rows[i]]; draw(); } },
  rdSave: async () => {
    collect(); const s = stu();
    const r = await call('t.updateStudent', { sid: s.id, patch: { roadmap: rows } });
    s.roadmap = r.s.roadmap; rows = JSON.parse(JSON.stringify(s.roadmap)); draw(); toast('Маршрут сохранён');
  }
};
