// Кабинет преподавателя: вход, маршрутизация, запуск.
import { $, esc } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { bindEvents, register, act, onEnter } from '../core/ui.js';
import { S } from './state.js';
import { rList, rStu, studentActions } from './students.js';
import { rSettings, settingsActions } from './settings.js';
import { lessonActions } from './lessons.js';
import { subActions } from './subscription.js';
import { asgActions } from './assignments.js';
import { reviewActions } from './review.js';
import { profileActions } from './profile.js';
import { reportActions } from './report.js';

function render() { ({ list: rList, stu: rStu, settings: rSettings })[S.v.page](); }

function loginView() {
  $('#app').innerHTML = `<section><h2>Вход</h2><label class="f" for="pw">Пароль преподавателя</label><input type="password" id="pw" ${onEnter('doLogin')}><div class="acts"><button class="p" ${act('doLogin')}>Войти</button></div><div id="msg" class="msg"></div></section>`;
  $('#pw').focus();
}
async function boot() {
  try { S.data = await rpc('t.load'); render(); }
  catch (e) {
    if (e.status === 401) loginView();
    else $('#app').innerHTML = `<section><p>Не удалось загрузить данные: ${esc(e.message)}</p><p class="hint">Проверьте подключение базы данных и переменные окружения (см. README).</p></section>`;
  }
}

S.render = render; S.login = loginView;
register({
  doLogin: async () => { try { await rpc('t.login', { password: $('#pw').value }); boot(); } catch (e) { $('#msg').textContent = e.message; } },
  logout: async () => { await rpc('t.logout'); loginView(); },
  ...studentActions, ...settingsActions, ...lessonActions, ...subActions, ...asgActions, ...reviewActions, ...profileActions, ...reportActions
});
bindEvents();
boot();
