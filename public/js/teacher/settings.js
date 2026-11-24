// Настройки: схемы форм (поля ученика, разделы отчёта по уроку, вопросы рефлексии), выгрузка данных, журнал действий.
import { $, $$, esc, toast, download } from '../core/util.js';
import { act } from '../core/ui.js';
import { FIELD_TYPES } from '../domain/forms.js';
import { S, call } from './state.js';

const SCHEMAS = [
  ['fields', 'Поля ученика', 'Эти поля появляются в профиле каждого ученика. «Ученику» = поле видно ему на его странице.'],
  ['report', 'Отчёт по уроку', 'Разделы отчёта. «Ученику» = раздел виден ученику после публикации отчёта. Остальные остаются только у вас.'],
  ['reflect', 'Мини-рефлексия ученика', 'Вопросы, на которые ученик отвечает после урока. «Ученику» = вопрос показывается ученику.']
];
let edit = {};

export function rSettings() {
  edit = {}; SCHEMAS.forEach(([n]) => { edit[n] = JSON.parse(JSON.stringify(S.data[n])); });
  $('#app').innerHTML = `<div class="top2"><button class="l" ${act('toList')}>← Все ученики</button><h2 style="margin:0">Настройки</h2></div>
  ${SCHEMAS.map(([n, title, hint]) => `<section><h2>${title}</h2><p class="hint">${hint}</p><div id="sc_${n}">${rows(n)}</div><div class="acts"><button ${act('addDef', n)}>+ Добавить</button><button class="p" ${act('saveSchema', n)}>Сохранить</button></div></section>`).join('')}
  <section><h2>Данные и безопасность</h2>
  <ul class="hint"><li>В базе всё хранится в зашифрованном виде (AES-256-GCM), ключ лежит только в переменных окружения Vercel.</li><li>Ссылки учеников не хранятся открыто. Если ссылка попала не туда, выдайте новую на странице ученика.</li><li>Журнал действий не содержит содержимого, только «что и над кем».</li></ul>
  <div class="acts"><button ${act('exportAll')}>Скачать все данные (JSON)</button><button ${act('showAudit')}>Показать журнал действий</button><button ${act('logout')}>Выйти</button></div><div id="audit"></div></section>`;
}

function rows(n) {
  return edit[n].map((d, i) => `<div class="sdef ${d.archived ? 'arch' : ''}" data-i="${i}" data-key="${esc(d.key)}" data-hint="${esc(d.hint || '')}">
  <input type="text" data-p="label" value="${esc(d.label)}" placeholder="Название" aria-label="Название">
  <select data-p="type" aria-label="Тип">${Object.entries(FIELD_TYPES).map(([k, v]) => `<option value="${k}" ${d.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
  <input type="text" data-p="options" value="${esc((d.options || []).join(', '))}" placeholder="Варианты через запятую (для списков)" aria-label="Варианты">
  <label class="inl"><input type="checkbox" data-p="studentVisible" ${d.studentVisible ? 'checked' : ''}> ученику</label>
  <span><label class="inl"><input type="checkbox" data-p="archived" ${d.archived ? 'checked' : ''}> архив</label> <button class="l" ${act('moveDef', n, i, -1)} aria-label="Выше">↑</button><button class="l" ${act('moveDef', n, i, 1)} aria-label="Ниже">↓</button></span></div>`).join('');
}
/** Считывает правки из формы в edit[n]. */
function collect(n) {
  edit[n] = $$('#sc_' + n + ' .sdef').map(r => {
    const g = p => r.querySelector(`[data-p="${p}"]`);
    const d = { key: r.dataset.key, label: g('label').value, type: g('type').value, studentVisible: g('studentVisible').checked, archived: g('archived').checked, hint: r.dataset.hint || undefined };
    if (d.type === 'select' || d.type === 'multiselect') d.options = g('options').value.split(',').map(x => x.trim()).filter(Boolean);
    return d;
  });
}

export const settingsActions = {
  addDef: (el, n) => { collect(n); edit[n].push({ key: '', label: 'Новое поле', type: 'text', studentVisible: false }); $('#sc_' + n).innerHTML = rows(n); },
  moveDef: (el, n, i, dir) => {
    collect(n); const j = i + dir;
    if (j >= 0 && j < edit[n].length) { [edit[n][i], edit[n][j]] = [edit[n][j], edit[n][i]]; $('#sc_' + n).innerHTML = rows(n); }
  },
  saveSchema: async (el, n) => {
    collect(n);
    const r = await call('t.saveSchema', { name: n, defs: edit[n] });
    S.data[n] = r.defs; edit[n] = JSON.parse(JSON.stringify(r.defs)); $('#sc_' + n).innerHTML = rows(n); toast('Сохранено');
  },
  exportAll: async () => { const r = await call('t.export', {}); download(JSON.stringify(r, null, 2), 'word-trainer-export-' + new Date().toISOString().slice(0, 10) + '.json', 'application/json'); },
  showAudit: async () => {
    const r = await call('t.audit', {});
    $('#audit').innerHTML = r.entries.length ? '<table><tr><th>Время</th><th>Действие</th><th>Объект</th></tr>' + r.entries.map(e => `<tr><td>${new Date(e.t).toLocaleString('ru-RU')}</td><td>${esc(e.op)}</td><td>${esc([e.sid, e.aid, e.lid].filter(Boolean).join(' · ').slice(0, 60))}</td></tr>`).join('') + '</table>' : '<p class="hint">Журнал пуст.</p>';
  }
};
