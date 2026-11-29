// Задания: список выданных и форма «Новое задание» (слова, уровень, типы, интервалы повторений).
import { $, $$, esc, sv, toast, pc } from '../core/util.js';
import { act, onInput, onChange } from '../core/ui.js';
import { S, stu, curPack, call, rvD, copy, linkA } from './state.js';
import { GROUPS, LEVELS, DEFAULT_PLAN, ROLES } from '../domain/constants.js';
import { TASKS } from '../domain/tasks.js';
import { pst } from '../domain/stats.js';
import { today, fd } from '../domain/schedule.js';
import { uid } from '../core/util.js';

const chips = a => {
  if (a.D.kind === 'html') {
    const rs = (a.snap && a.snap.results) || [], pcs = rs.filter(r => r.max > 0).map(r => pc(r.score, r.max));
    if (a.review && a.review.h) pcs.push(pc(a.review.h.score, a.review.h.max));
    return `<span class="chip ${rs.length ? 'ok' : ''}">HTML · попыток: ${rs.length}${pcs.length ? ' · лучший ' + Math.max(...pcs) + '%' : ''}</span>`;
  }
  return [0, 1, 2].map(k => { const st = a.snap && pst(rvD(a), a.snap, k); return `<span class="chip ${st && st.fin ? 'ok' : ''}">${k + 1}: ${!st ? '—' : st.fin ? '✓ ' + st.acc + '%' : st.done + '/' + st.n}</span>`; }).join(' ');
};

export function tAsg() {
  const s = stu(), as = Object.entries(s.asg).sort((a, b) => (b[1].D.date || '').localeCompare(a[1].D.date || '') || b[1].created - a[1].created);
  $('#tb').innerHTML = `<section><p class="hint">Ученик открывает свою ссылку, результаты появляются здесь автоматически (кнопка «Обновить» сверху). Проверка сохраняется сразу, ученик видит её на своей странице.</p></section>` +
    (as.length ? as.map(([id, a]) => {
      const les = a.D.lid && s.lessons[a.D.lid];
      return `<section><h3>${esc(a.D.title || 'Без темы')} · ${fd(a.D.date)}${a.D.role ? ` <span class="chip">${ROLES[a.D.role].ru}</span>` : ''}</h3><div class="hint">${les ? 'Урок: ' + esc(les.title || fd(les.date)) + ' · ' : ''}${a.D.kind === 'html' ? 'HTML-упражнение из библиотеки' : `Уровень: ${LEVELS[a.D.level] ? LEVELS[a.D.level].ru : '—'} · слов: ${a.D.words.length} · практики через ${a.D.plan.join(', ')} дн.`}</div>
      <div style="margin:8px 0">${chips(a)}${a.review ? ' <span class="chip ok">проверено</span>' : ''}</div>
      <div class="acts" style="margin-top:6px"><button class="s" ${act('copyAsg', id)}>Ссылка на задание</button>${a.snap || a.D.kind === 'html' ? `<button class="s p" ${act('openRev', id)}>Проверить</button><button class="s" ${act('openRep', id)}>Отчёт (PDF)</button>` : ''}<button class="s" ${act('delA', id)}>Удалить</button></div></section>`;
    }).join('') : '<section><p class="hint">Заданий пока нет. Создайте первое на вкладке «Новое задание».</p></section>');
}

export function tNew() {
  const s = stu(), dr = S.dr[s.id] || {}, lessons = Object.values(s.lessons || {}).sort((a, b) => b.date.localeCompare(a.date)), sets = S.data.libs.filter(x => x.kind === 'words');
  const types = TASKS.filter(t => !t.hidden);
  $('#tb').innerHTML = `<div ${onInput('draft')} ${onChange('draft')}><section><h2>Новое задание для ${esc(s.name)}</h2>
  <p class="hint">Получится одно задание с тремя мини-практиками (узнавание, вспоминание, использование) для интервальных повторений.</p>
  ${lessons.length ? `<div class="fld"><label class="f" for="lsel">Урок (необязательно)</label><select id="lsel" ${onChange('pickLesson')}><option value="">Без привязки к уроку</option>${lessons.map(l => `<option value="${esc(l.id)}">${fd(l.date)} · ${esc(l.title || 'Урок')}</option>`).join('')}</select></div>` : ''}
  ${sets.length ? `<div class="fld"><label class="f" for="setsel">Подставить набор из библиотеки</label><select id="setsel" ${onChange('pickSet')}><option value="">—</option>${sets.map(x => `<option value="${esc(x.id)}">${esc(x.title)} (${x.words.length})</option>`).join('')}</select></div>` : ''}
  <div class="two"><div class="fld"><label class="f" for="tt">Название</label><input type="text" id="tt" placeholder="Например, Travel vocabulary"></div><div class="fld"><label class="f" for="dt">Дата урока</label><input type="date" id="dt" value="${today()}"></div></div>
  <div class="two"><div class="fld"><label class="f" for="topic">Тег темы (для словаря ученика)</label><input type="text" id="topic" placeholder="Например, Travel"></div><div class="fld"><label class="f" for="role">Роль задания</label><select id="role" ${onChange('roleChange')}><option value="">Без роли</option><option value="class">${ROLES.class.ru}</option><option value="home">${ROLES.home.ru}</option></select></div></div>
  <div class="ls"><label><input type="checkbox" id="todict"><span><b>Добавить слова в личный словарь ученика</b><small>обычно для лексической домашней работы; включается само для роли «Домашняя работа»</small></span></label></div>
  <label class="f">Когда рекомендовать практики (дней после урока)</label><div class="two3"><input type="number" id="i1" min="0" value="${DEFAULT_PLAN[0]}" aria-label="Практика 1"><input type="number" id="i2" min="0" value="${DEFAULT_PLAN[1]}" aria-label="Практика 2"><input type="number" id="i3" min="0" value="${DEFAULT_PLAN[2]}" aria-label="Практика 3"></div>
  <label class="f">Уровень сложности</label><div class="seg">${Object.entries(LEVELS).map(([k, v]) => `<label><input type="radio" name="lv" value="${k}" ${k === 'mid' ? 'checked' : ''}><span>${v.ru}</span></label>`).join('')}</div><div class="hint" id="lvd"></div></section>
  <section><h2>Слова</h2><label class="f" for="ws">Слово - перевод | пример (по одному в строке)</label><textarea id="ws" placeholder="apple - яблоко | I eat an apple every morning.&#10;to borrow - одалживать | Can I borrow your pen?&#10;well-known - известный"></textarea><div class="hint">Пример после «|» необязателен, но без него не будут работать «собрать предложение» и «вставить пропущенное слово». Разделитель слова и перевода: « - », «—», «;», «=» или Tab.</div><div class="acts"><button type="button" ${act('saveToLib')}>Сохранить эти слова как набор в библиотеку</button></div></section>
  <section><h2>Типы заданий</h2><div><button class="l" type="button" ${act('setAll', 1)}>Выбрать все</button> <button class="l" type="button" ${act('setAll', 0)}>Снять все</button></div><div class="gg">
  ${GROUPS.map(g => `<div class="gc${g.id === 'write' ? ' wide' : ''}"><div class="gh"><h3>${g.ru}</h3><button class="l" type="button" ${act('setG')}>Все</button></div><div class="hint" style="margin:0 0 4px">${g.ruD}</div><div class="ls">${types.filter(t => t.group === g.id).map(t => `<label><input type="checkbox" data-t="${t.id}" checked><span><b>${t.ru}</b><small>${t.hint}</small></span></label>`).join('')}</div>
  ${g.id === 'write' ? '<label class="f" for="nw">Сколько слов брать в «свои предложения» и «объяснить слово»</label><input type="number" id="nw" min="1" max="30" value="5" style="max-width:120px"><label class="f" for="cu">Свои творческие задания (по одному в строке)</label><textarea id="cu" style="min-height:90px" placeholder="Опиши свой идеальный выходной (5 предложений)&#10;Напиши отзыв на фильм, который смотрел недавно"></textarea>' : ''}</div>`).join('')}</div></section>
  <section><h2>Доп. задания и абонемент</h2><div id="exs" style="margin-top:10px"></div><button type="button" ${act('addEx')}>+ Добавить ссылку</button>
  <div class="ls" style="margin-top:14px"><label><input type="checkbox" id="ss" ${curPack(s) ? 'checked' : ''}><span><b>Показывать ученику остаток занятий в абонементе</b><small>Число попадёт в его личный кабинет</small></span></label></div></section></div>
  <section><div class="acts" style="margin-top:6px"><button class="p" ${act('gen')}>Создать задание и получить ссылку</button></div><div id="msg" class="msg"></div></section>`;
  if (dr.raw !== undefined) {
    $('#tt').value = dr.title || ''; $('#dt').value = dr.date || today(); $('#ws').value = dr.raw || ''; $('#cu').value = dr.cu || ''; $('#nw').value = dr.nw || 5;
    [1, 2, 3].forEach((n, i) => { $('#i' + n).value = (dr.iv || DEFAULT_PLAN)[i]; });
    const r = document.querySelector(`[name=lv][value="${dr.level}"]`); if (r) r.checked = true;
    $('#ss').checked = !!dr.showSub; $('#topic').value = dr.topic || ''; $('#role').value = dr.role || ''; $('#todict').checked = !!dr.toDict;
    $$('[data-t]').forEach(c => { c.checked = (dr.types || []).includes(c.dataset.t); });
    (dr.extras || []).forEach(x => addEx(x.title, x.url));
    if ($('#lsel')) $('#lsel').value = dr.lid || '';
  } else {
    if (dr.role) { $('#role').value = dr.role; $('#todict').checked = dr.role === 'home'; }
    if (dr.title) $('#tt').value = dr.title; if (dr.date) $('#dt').value = dr.date; if ($('#lsel') && dr.lid) $('#lsel').value = dr.lid;
  }
  if (!$('#exs .ex')) addEx();
  lvd(); $$('[name=lv]').forEach(r => { r.onchange = lvd; });
}

const lvl = () => document.querySelector('[name=lv]:checked').value;
const lvd = () => { $('#lvd').textContent = LEVELS[lvl()].desc; };
function addEx(t = '', u = '') {
  const d = document.createElement('div'); d.className = 'ex';
  d.innerHTML = `<input type="text" placeholder="Название (необязательно)" aria-label="Название" value="${esc(t)}"><input type="text" placeholder="https://..." aria-label="Ссылка" value="${esc(u)}"><button type="button" aria-label="Удалить" ${act('delEx')}>✕</button>`;
  $('#exs').appendChild(d);
}
function readF() {
  return {
    title: $('#tt').value.trim(), date: $('#dt').value, level: lvl(), topic: $('#topic').value.trim(), role: $('#role').value, toDict: $('#todict').checked, raw: $('#ws').value, cu: $('#cu').value, nw: +$('#nw').value || 5, iv: [1, 2, 3].map(n => +$('#i' + n).value || 0), showSub: $('#ss').checked,
    lid: $('#lsel') ? $('#lsel').value : '', types: $$('[data-t]:checked').map(c => c.dataset.t),
    extras: $$('#exs .ex').map(r => { const i = r.querySelectorAll('input'); return { title: i[0].value.trim(), url: i[1].value.trim() }; })
  };
}
export function parse(raw) {
  return raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const [a, ...r] = l.split(/\s*\|\s*/), e = r.join(' | ').trim(), p = a.split(/\s+[-–—]\s+|\t|\s*;\s*|\s*=\s*/);
    return p.length < 2 ? null : { w: p[0].trim(), t: p.slice(1).join(', ').trim(), e };
  }).filter(x => x && x.w && x.t);
}

export const asgActions = {
  draft: () => { const s = stu(); S.dr[s.id] = readF(); sv('wt3:drafts', S.dr); },
  pickLesson: el => {
    const l = stu().lessons[el.value];
    if (l) { $('#dt').value = l.date; if (!$('#tt').value.trim()) $('#tt').value = l.title || ''; }
    asgActions.draft();
  },
  setAll: (el, on) => { $$('[data-t]').forEach(c => { c.checked = !!on; }); asgActions.draft(); },
  setG: el => { const c = $$('[data-t]', el.closest('.gc')), a = c.some(x => !x.checked); c.forEach(x => { x.checked = a; }); asgActions.draft(); },
  addEx: () => addEx(),
  delEx: el => { el.closest('.ex').remove(); asgActions.draft(); },
  copyAsg: (el, id) => copy(linkA(stu(), id)),
  openRev: (el, id) => { S.v.tab = 'rev'; S.v.aid = id; S.render(); },
  openRep: (el, id) => { S.v.tab = 'rep'; S.v.aid = id; S.render(); },
  delA: async (el, id) => {
    if (!confirm('Удалить это задание и его результаты?')) return;
    await call('t.delAsg', { sid: S.v.sid, aid: id }); delete stu().asg[id]; S.render();
  },
  gen: async () => {
    const s = stu(), d = readF(), m = $('#msg'), words = parse(d.raw), custom = d.cu.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
    if (words.length < 2) { m.textContent = 'Добавьте минимум 2 слова в формате «слово - перевод».'; return; }
    if (!d.types.length && !custom.length) { m.textContent = 'Выберите хотя бы один тип заданий или добавьте своё творческое задание.'; return; }
    if (!(d.iv[0] <= d.iv[1] && d.iv[1] <= d.iv[2])) { m.textContent = 'Интервалы между практиками должны идти по возрастанию.'; return; }
    const D = { aid: uid(), student: s.name, title: d.title, topic: d.topic || d.title, role: d.role, toDict: d.toDict, date: d.date || today(), level: d.level, words, extras: d.extras.filter(x => x.url), types: d.types, nw: d.nw, custom, plan: d.iv, showSub: d.showSub, lid: d.lid || undefined };
    const created = Date.now(), r = await call('t.saveAsg', { sid: s.id, D, created });
    s.asg[D.aid] = { D: r.D, created };
    delete S.dr[s.id]; sv('wt3:drafts', S.dr); copy(linkA(s, D.aid));
    m.innerHTML = `Готово: задание добавлено, ссылка скопирована: <b>${esc(linkA(s, D.aid))}</b>${words.some(w => !w.e) && (d.types.includes('so') || d.types.includes('ga')) ? '<br>У слов без примера задания на предложения пропущены.' : ''} <button class="s" ${act('toAsg')}>К заданиям</button>`;
  },
  roleChange: el => { $('#todict').checked = el.value === 'home'; asgActions.draft(); },
  pickSet: el => {
    const it = S.data.libs.find(x => x.id === el.value);
    if (it) { $('#ws').value = it.words.map(w => w.w + ' - ' + w.t + (w.e ? ' | ' + w.e : '')).join('\n'); if (!$('#tt').value.trim()) $('#tt').value = it.title; $('#topic').value = it.topic || it.title; }
    asgActions.draft();
  },
  saveToLib: async () => {
    const words = parse($('#ws').value), title = $('#tt').value.trim() || prompt('Название набора:');
    if (!title) return;
    if (words.length < 2) { toast('Добавьте минимум 2 слова'); return; }
    const r = await call('t.libSave', { item: { kind: 'words', title, topic: $('#topic').value.trim() || title, tags: '', words } });
    S.data.libs.push(r.item); toast('Набор сохранён в библиотеку');
  },
  toAsg: () => { S.v.tab = 'asg'; S.render(); }
};
