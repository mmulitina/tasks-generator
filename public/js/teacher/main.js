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
import { rLib, libActions } from './library.js';
import { tdictActions } from './tdict.js';
import { roadActions } from './road.js';
import { asksActions } from './asks.js';

function render() { ({ list: rList, stu: rStu, settings: rSettings, lib: rLib })[S.v.page](); }

function loginView() {
  $('#app').innerHTML = `<section><h2>Вход</h2><label class="f" for="pw">Пароль преподавателя</label><input type="password" id="pw" ${onEnter('doLogin')}><div class="acts"><button class="p" ${act('doLogin')}>Войти</button></div><div id="msg" class="msg"></div></section>`;
  $('#pw').focus();
}
async function boot() {
  try { S.data = await rpc('t.load'); render(); }
  catch (e) {
    if (e.status === 401) loginView();
    else $('#app').innerHTML = `<section><p>Не удалось загрузить данные: ${esc(e.message)}</p><p class="hint">Нажмите «Проверить настройки»: она покажет, что именно не так (переменные окружения, база данных, записи старого формата).</p><div class="acts"><button class="p" ${act('check')}>Проверить настройки</button></div><div id="diag"></div></section>`;
  }
}

S.render = render; S.login = loginView;
register({
  doLogin: async () => { try { await rpc('t.login', { password: $('#pw').value }); boot(); } catch (e) { $('#msg').textContent = e.message; } },
  check: async () => {
    const r = await rpc('sys.check'), ok = v => (v ? '✓' : '✗ не задано');
    $('#diag').innerHTML = `<table><tr><td>TEACHER_PASSWORD</td><td>${ok(r.env.TEACHER_PASSWORD)}</td></tr><tr><td>DATA_ENCRYPTION_KEY (16+ символов)</td><td>${ok(r.env.DATA_ENCRYPTION_KEY)}</td></tr><tr><td>Адрес базы (KV_REST_API_URL)</td><td>${ok(r.env.REDIS_URL)}</td></tr><tr><td>Токен базы (KV_REST_API_TOKEN)</td><td>${ok(r.env.REDIS_TOKEN)}</td></tr><tr><td>Соединение с базой</td><td>${r.redis === 'ok' ? '✓' : '✗ ' + esc(r.redis)}</td></tr><tr><td>Записи старого формата или под другим ключом</td><td>${r.records && typeof r.records === 'object' ? (r.records.unreadable ? '✗ ' + r.records.unreadable + ' шт.: очистите базу или подключите новую (см. README)' : '✓ нет') : '—'}</td></tr></table>`;
  },
  logout: async () => { await rpc('t.logout'); loginView(); },
  ...studentActions, ...settingsActions, ...lessonActions, ...subActions, ...asgActions, ...reviewActions, ...profileActions, ...reportActions, ...libActions, ...tdictActions, ...roadActions, ...asksActions
});
bindEvents();
boot();
