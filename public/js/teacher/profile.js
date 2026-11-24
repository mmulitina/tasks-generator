// Профиль ученика: поля настраиваются в «Настройки → Поля ученика», значения хранятся у ученика.
import { $, esc, toast } from '../core/util.js';
import { act } from '../core/ui.js';
import { formHtml, readForm } from '../core/form.js';
import { S, stu, call } from './state.js';

export function tProfile() {
  const s = stu();
  $('#tb').innerHTML = `<section><h2>Профиль</h2><div class="fld"><label class="f" for="pname">Имя или псевдоним</label><input type="text" id="pname" value="${esc(s.name)}"></div>
  <div id="pform">${formHtml(S.data.fields, s.fields || {}, { showVisibility: true })}</div>
  <div class="acts"><button class="p" ${act('saveProfile')}>Сохранить</button></div>
  <p class="hint">Набор полей меняется в «Настройки → Поля ученика»: можно добавлять свои поля, не трогая код. Поля с пометкой «видно ученику» показываются на его странице. Не храните здесь фамилии, контакты и другие персональные данные.</p></section>`;
}
export const profileActions = {
  saveProfile: async () => {
    const s = stu(), fields = readForm($('#pform'), S.data.fields);
    const r = await call('t.updateStudent', { sid: s.id, patch: { name: $('#pname').value, fields } });
    Object.assign(s, { name: r.s.name, fields: r.s.fields }); toast('Сохранено'); S.render();
  }
};
