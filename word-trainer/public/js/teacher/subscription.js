// Абонементы: остаток занятий, ручные списания, оформление нового. Проведённые уроки списываются сами (вкладка «Уроки»).
import { $, esc, toast } from '../core/util.js';
import { act } from '../core/ui.js';
import { S, stu, curPack, left, call } from './state.js';
import { today, dayDiff, fd } from '../domain/schedule.js';

export function tSub() {
  const s = stu(), p = curPack(s);
  let h = '<section>';
  if (!p) h += '<h3>Абонемента пока нет</h3><p class="hint">Оформите первый абонемент ниже.</p>';
  else {
    const l = left(p), ex = p.exp ? dayDiff(today(), p.exp) : null;
    h += `<div class="rh2"><div class="big">${l}<small> из ${p.size}</small></div><div><b>занятий осталось</b><div class="hint">${p.price ? p.price + ' ₽ за абонемент · ' : ''}с ${fd(p.start)}${p.exp ? ' · до ' + fd(p.exp) + (ex < 0 ? ' (срок истёк)' : ex <= 7 ? ' (скоро истекает)' : '') : ''}</div>${l <= 1 ? '<span class="chip w">пора продлевать</span>' : ''}</div></div>
    <div class="dots2">${Array.from({ length: p.size }, (_, i) => `<i class="${i < p.lessons.length ? 'u' : ''}"></i>`).join('')}</div>
    <div class="ad"><input type="date" id="ld" value="${today()}"><input type="text" id="ln" placeholder="Комментарий (необязательно)"><button class="p" ${act('addL')} ${l <= 0 ? 'disabled' : ''}>+ Списать занятие</button><button ${act('undoL')} ${p.lessons.length ? '' : 'disabled'}>Отменить последнее</button></div>
    <p class="hint">Уроки со статусом «Проведён» списываются автоматически, ручное списание нужно только для занятий вне раздела «Уроки».</p>` +
      (p.lessons.length ? '<table><tr><th>Дата</th><th>Комментарий</th></tr>' + p.lessons.slice().reverse().map(x => `<tr><td>${fd(x.d)}</td><td>${esc(x.n || '')}${x.lid ? ' <span class="chip">урок</span>' : ''}</td></tr>`).join('') + '</table>' : '');
  }
  h += `</section><section><h3>Новый абонемент</h3><div class="two3"><div><label class="f">Занятий</label><input type="number" id="ps" value="8" min="1"></div><div><label class="f">Цена, ₽</label><input type="number" id="pp"></div><div><label class="f">Начало</label><input type="date" id="pd" value="${today()}"></div><div><label class="f">Действует до</label><input type="date" id="pe"></div></div><div class="acts"><button class="p" ${act('newPack')}>Оформить абонемент</button></div></section>`;
  if (s.packs.length > 1) h += '<section><h3>Прошлые абонементы</h3><table><tr><th>Период</th><th>Проведено</th></tr>' + s.packs.slice(0, -1).reverse().map(x => `<tr><td>${fd(x.start)}${x.exp ? ' — ' + fd(x.exp) : ''}</td><td>${x.lessons.length} из ${x.size}</td></tr>`).join('') + '</table></section>';
  $('#tb').innerHTML = h;
}

async function savePacks(s) {
  const r = await call('t.updateStudent', { sid: s.id, patch: { packs: s.packs } });
  s.packs = r.s.packs; S.render();
}
export const subActions = {
  addL: () => { const s = stu(), p = curPack(s); if (!p || left(p) <= 0) return; p.lessons.push({ d: $('#ld').value || today(), n: $('#ln').value.trim() }); return savePacks(s); },
  undoL: () => { const s = stu(), p = curPack(s); if (p && p.lessons.length) { p.lessons.pop(); return savePacks(s); } },
  newPack: () => {
    const s = stu(), size = +$('#ps').value;
    if (!size || size < 1) return toast('Укажите число занятий');
    s.packs.push({ size, price: +$('#pp').value || 0, start: $('#pd').value || today(), exp: $('#pe').value || '', lessons: [] });
    return savePacks(s);
  }
};
