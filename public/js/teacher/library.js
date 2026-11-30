// Библиотека заданий: тематические наборы слов и HTML-упражнения. Назначаются одному или нескольким ученикам.
import { $, $$, esc, toast, sv } from '../core/util.js';
import { act, onInput, onChange } from '../core/ui.js';
import { S, call, refresh } from './state.js';
import { LEVELS, ROLES, DEFAULT_PLAN } from '../domain/constants.js';
import { htmlWarnings, bytes, MAX_HTML_BYTES } from '../domain/library.js';
import { today } from '../domain/schedule.js';
import { parse } from './assignments.js';

const L = S.lib = { q: '', tag: '', edit: null, assign: null, html: null, preview: null }; // edit: null | 'new-words' | 'new-html' | id

const kb = n => (n < 1000 ? n + ' Б' : Math.round(n / 1000) + ' КБ');
const lines = ws => (ws || []).map(w => w.w + ' - ' + w.t + (w.e ? ' | ' + w.e : '')).join('\n');

export function rLib() {
  if (L.assign) return assignPanel();
  if (L.edit) return editor();
  const items = S.data.libs, q = L.q.toLowerCase(), tags = [...new Set(items.flatMap(x => [x.topic, ...x.tags]).filter(Boolean))].sort();
  const list = items.filter(x => (!L.tag || x.topic === L.tag || x.tags.includes(L.tag)) && (!q || (x.title + ' ' + x.topic + ' ' + x.tags.join(' ')).toLowerCase().includes(q)));
  $('#app').innerHTML = `<div class="top2"><button class="l" ${act('toList')}>← Все ученики</button><h2 style="margin:0">Библиотека заданий</h2><span style="flex:1"></span><button class="p" ${act('libNew', 'words')}>+ Набор слов</button><button class="p" ${act('libNew', 'html')}>+ HTML-упражнение</button></div>
  <section><div class="ad"><input type="text" id="lq" placeholder="Поиск по названию и тегам…" value="${esc(L.q)}" ${onInput('libQ')}></div>
  <div class="tagrow"><button class="chip ${L.tag ? '' : 'ok'}" ${act('libTag', '')}>Все (${items.length})</button>${tags.map(t => `<button class="chip ${L.tag === t ? 'ok' : ''}" ${act('libTag', t)}>${esc(t)}</button>`).join('')}</div>
  <div id="llist">${listHtml(list)}</div></section>`;
}
function listHtml(list) {
  if (!list.length) return '<p class="hint">Пока пусто. Добавьте набор слов или загрузите HTML-упражнение. Готовый набор можно сохранить и прямо из формы «Новое задание».</p>';
  return list.map(x => `<div class="lcard"><h3>${esc(x.title)}</h3><div style="margin:6px 0"><span class="chip ${x.kind === 'html' ? 'w2' : ''}">${x.kind === 'html' ? (x.usage === 'roadmap' ? 'Интерактивный маршрут · ' : 'HTML-упражнение · ') + kb(x.htmlSize) : 'Набор слов · ' + x.words.length}</span> ${x.topic ? `<span class="chip">${esc(x.topic)}</span>` : ''} ${x.tags.map(t => `<span class="chip">${esc(t)}</span>`).join(' ')}</div>${x.notes ? `<div class="hint">${esc(x.notes)}</div>` : ''}
  <div class="acts" style="margin-top:8px"><button class="s p" ${act('libAssign', x.id)}>${x.usage === 'roadmap' ? 'Назначить маршрутом' : 'Назначить'}</button><button class="s" ${act('libEdit', x.id)}>Изменить</button>${x.kind === 'html' ? `<button class="s" ${act('libPreview', x.id)}>Предпросмотр</button>` : ''}<button class="s" ${act('libDel', x.id)}>Удалить</button></div></div>`).join('');
}

function editor() {
  const isNew = L.edit.startsWith('new-'), kind = isNew ? L.edit.slice(4) : S.data.libs.find(x => x.id === L.edit).kind;
  const it = isNew ? { kind, title: '', topic: '', tags: [], notes: '', words: [] } : S.data.libs.find(x => x.id === L.edit);
  $('#app').innerHTML = `<div class="top2"><button class="l" ${act('libBack')}>← К библиотеке</button><h2 style="margin:0">${isNew ? 'Новый' : 'Изменить'}: ${kind === 'html' ? 'HTML-упражнение' : 'набор слов'}</h2></div>
  <section><div class="two"><div class="fld"><label class="f" for="lt">Название</label><input type="text" id="lt" value="${esc(it.title)}"></div><div class="fld"><label class="f" for="ltopic">Тема (тег для словаря ученика)</label><input type="text" id="ltopic" value="${esc(it.topic)}"></div></div>
  <div class="fld"><label class="f" for="ltags">Теги через запятую</label><input type="text" id="ltags" value="${esc(it.tags.join(', '))}" placeholder="B1, travel, grammar"></div>
  <div class="fld"><label class="f" for="lnotes">Заметка для себя</label><input type="text" id="lnotes" value="${esc(it.notes)}"></div>
  ${kind === 'words' ? `<div class="fld"><label class="f" for="lw">Слова: слово - перевод | пример (по одному в строке)</label><textarea id="lw" style="min-height:220px">${esc(lines(it.words))}</textarea></div>` :
    `${isNew ? '<div class="fld"><label class="f" for="lusage">Назначение</label><select id="lusage"><option value="exercise">Упражнение или урок (результат попадает в статистику)</option><option value="roadmap">Интерактивный маршрут (для вкладки «Маршрут»)</option></select></div>' : `<p class="hint">Назначение: ${it.usage === 'roadmap' ? 'интерактивный маршрут' : 'упражнение'}.</p>`}<div class="fld"><label class="f" for="lfile">HTML-файл (до ${kb(MAX_HTML_BYTES)})</label><input type="file" id="lfile" accept=".html,text/html" ${onChange('libFile')}>${isNew ? '' : `<p class="hint">Сейчас загружен файл ${kb(it.htmlSize)}. Выберите новый файл, чтобы заменить его.</p>`}</div><div id="lwarn"></div>
    <p class="hint">Упражнение отправляет результат вызовом <code>WT.report({score: 7, max: 10})</code>, интерактивный маршрут получает статусы тем через <code>WT.onPath(...)</code>. Как подготовить файл: HTML-TASKS.md. Название, тему и теги можно задать в самом файле: <code>&lt;title&gt;</code>, <code>&lt;meta name="wt:topic"&gt;</code>, <code>&lt;meta name="wt:tags"&gt;</code>.</p>`}
  <div class="acts"><button class="p" ${act('libSave')}>Сохранить</button></div><div id="msg" class="msg"></div></section>`;
}

function assignPanel() {
  const it = S.data.libs.find(x => x.id === L.assign), studs = Object.values(S.data.students).filter(s => !s.archived);
  const road = it.usage === 'roadmap';
  $('#app').innerHTML = `<div class="top2"><button class="l" ${act('libBack')}>← К библиотеке</button><h2 style="margin:0">${road ? 'Назначить маршрутом' : 'Назначить'}: ${esc(it.title)}</h2></div>
  <section><h3>Кому</h3>${studs.length ? `<div class="ls">${studs.map(s => `<label><input type="checkbox" data-sid="${esc(s.id)}"><span><b>${esc(s.name)}</b></span></label>`).join('')}</div>` : '<p class="hint">Сначала добавьте учеников.</p>'}
  ${road ? `<p class="hint">Ученик увидит эту карту во вкладке My path. Карта получает статусы тем из «Маршрут» ученика (если в файле есть WT.onPath).</p><div class="acts"><button class="p" ${act('libDoRoadmap')}>Назначить маршрутом</button></div><div id="msg" class="msg"></div></section>` : `<div class="two3" style="margin-top:12px"><div class="fld"><label class="f" for="arole">Роль</label><select id="arole"><option value="">Без роли</option><option value="class">${ROLES.class.ru}</option><option value="home">${ROLES.home.ru}</option></select></div><div class="fld"><label class="f" for="adate">Дата</label><input type="date" id="adate" value="${today()}"></div>
  ${it.kind === 'words' ? `<div class="fld"><label class="f" for="alvl">Уровень</label><select id="alvl">${Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${k === 'mid' ? 'selected' : ''}>${v.ru}</option>`).join('')}</select></div>` : ''}</div>
  ${it.kind === 'words' ? `<div class="ls"><label><input type="checkbox" id="adict"><span><b>Добавить слова в личный словарь ученика</b><small>включается сам для домашней работы</small></span></label></div><p class="hint">Типы заданий: все с автопроверкой; интервалы практик: через ${DEFAULT_PLAN.join(', ')} дн. Тонкая настройка доступна во вкладке «Новое задание» ученика.</p>` : '<p class="hint">Результат упражнения попадёт в статистику каждого ученика отдельно.</p>'}
  <div class="acts"><button class="p" ${act('libDoAssign')}>Назначить</button></div><div id="msg" class="msg"></div></section>`}`;
  if (!road) $('#arole').onchange = () => { const d = $('#adict'); if (d) d.checked = $('#arole').value === 'home'; };
}

export const libActions = {
  toLib: () => { S.v = { page: 'lib' }; L.edit = L.assign = null; S.render(); },
  libQ: el => { L.q = el.value; const q = L.q.toLowerCase(); $('#llist').innerHTML = listHtml(S.data.libs.filter(x => (!L.tag || x.topic === L.tag || x.tags.includes(L.tag)) && (!q || (x.title + ' ' + x.topic + ' ' + x.tags.join(' ')).toLowerCase().includes(q)))); },
  libTag: (el, t) => { L.tag = t; rLib(); },
  libNew: (el, kind) => { L.edit = 'new-' + kind; L.html = null; rLib(); },
  libEdit: (el, id) => { L.edit = id; L.html = null; rLib(); },
  libBack: () => { L.edit = L.assign = null; rLib(); },
  libAssign: (el, id) => { L.assign = id; rLib(); },
  libFile: async el => {
    const f = el.files[0]; if (!f) return;
    const text = await f.text();
    if (bytes(text) > MAX_HTML_BYTES) { $('#lwarn').innerHTML = `<p class="msg">Файл слишком большой: ${kb(bytes(text))}</p>`; L.html = null; return; }
    L.html = text;
    // подсказки из файла: <title>, <meta name="wt:topic">, <meta name="wt:tags">
    // читаем название и метаданные регулярными выражениями: разбор через DOMParser шумел бы ошибками CSP на встроенных обработчиках файла
    const dec = x => x.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
    const metas = [...text.matchAll(/<meta\b[^>]*>/gi)].map(m => m[0]);
    const attr = (tag, a) => { const m = tag.match(new RegExp(a + '\\s*=\\s*("([^"]*)"|\'([^\']*)\')', 'i')); return m ? dec(m[2] !== undefined ? m[2] : m[3] || '') : ''; };
    const meta = n => { const t = metas.find(x => attr(x, 'name') === n); return t ? attr(t, 'content') : ''; };
    const ttl = (text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
    if (!$('#lt').value.trim() && ttl) $('#lt').value = dec(ttl).slice(0, 120);
    if (!$('#ltopic').value.trim() && meta('wt:topic')) $('#ltopic').value = meta('wt:topic');
    if (!$('#ltags').value.trim() && (meta('wt:tags') || meta('wt:level'))) $('#ltags').value = [meta('wt:level'), meta('wt:tags')].filter(Boolean).join(', ');
    const usage = $('#lusage') ? $('#lusage').value : ((S.data.libs.find(x => x.id === L.edit) || {}).usage || 'exercise');
    const w = htmlWarnings(text, usage);
    $('#lwarn').innerHTML = `<p class="hint">Файл прочитан: ${kb(bytes(text))}.</p>` + (w.length ? `<ul class="hint warn">${w.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="hint">Проверка пройдена: вызов WT.report найден.</p>');
  },
  libSave: async () => {
    const isNew = L.edit.startsWith('new-'), kind = isNew ? L.edit.slice(4) : S.data.libs.find(x => x.id === L.edit).kind, m = $('#msg');
    const item = { id: isNew ? undefined : L.edit, kind, usage: $('#lusage') ? $('#lusage').value : undefined, title: $('#lt').value, topic: $('#ltopic').value, tags: $('#ltags').value, notes: $('#lnotes').value };
    if (kind === 'words') { item.words = parse($('#lw').value); if (item.words.length < 2) { m.textContent = 'Добавьте минимум 2 слова в формате «слово - перевод».'; return; } }
    else { if (L.html != null) item.html = L.html; else if (isNew) { m.textContent = 'Выберите HTML-файл.'; return; } }
    try {
      const r = await call('t.libSave', { item });
      const i = S.data.libs.findIndex(x => x.id === r.item.id);
      if (i >= 0) S.data.libs[i] = r.item; else S.data.libs.push(r.item);
      toast('Сохранено'); L.edit = null; L.html = null; rLib();
    } catch (e) { m.textContent = e.message; }
  },
  libDel: async (el, id) => {
    if (!confirm('Удалить элемент из библиотеки?')) return;
    try { await call('t.libDel', { id }); S.data.libs = S.data.libs.filter(x => x.id !== id); rLib(); } catch (e) { /* сообщение уже показано */ }
  },
  libPreview: async (el, id) => {
    const { t } = await call('t.pageTicket', { libId: id });
    document.body.insertAdjacentHTML('beforeend', `<div class="modal" id="pv"><div class="mbox wide"><div class="top2" style="margin:0 0 8px"><b>Предпросмотр</b><span style="flex:1"></span><button class="l" ${act('closePv')}>Закрыть</button></div><iframe class="hframe" sandbox="allow-scripts allow-popups allow-forms" src="/api/page?t=${encodeURIComponent(t)}" title="Предпросмотр"></iframe><p class="hint">Результаты в предпросмотре не сохраняются.</p></div></div>`);
  },
  closePv: () => { const m = $('#pv'); if (m) m.remove(); },
  libDoRoadmap: async () => {
    const sids = $$('[data-sid]:checked').map(c => c.dataset.sid), m = $('#msg');
    if (!sids.length) { m.textContent = 'Выберите хотя бы одного ученика.'; return; }
    try { await call('t.assignRoadmap', { libId: L.assign, sids }); toast('Маршрут назначен: ' + sids.length); L.assign = null; await refresh(); } catch (e) { m.textContent = e.message; }
  },
  libDoAssign: async () => {
    const sids = $$('[data-sid]:checked').map(c => c.dataset.sid), m = $('#msg');
    if (!sids.length) { m.textContent = 'Выберите хотя бы одного ученика.'; return; }
    const role = $('#arole').value;
    try {
      const r = await call('t.assignLib', { libId: L.assign, sids, role, date: $('#adate').value, level: $('#alvl') ? $('#alvl').value : 'mid', toDict: $('#adict') ? $('#adict').checked : false });
      toast('Назначено: ' + r.created.length); L.assign = null; await refresh();
    } catch (e) { m.textContent = e.message; }
  }
};
