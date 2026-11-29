// Уроки: дата, тема, статус (проведён списывает занятие из абонемента), отчёт по схеме, публикация ученику, рефлексия ученика.
import { $, esc, toast } from '../core/util.js';
import { act } from '../core/ui.js';
import { formHtml, readForm, showValue } from '../core/form.js';
import { S, stu, call, linkA, refresh } from './state.js';
import { ROLES } from '../domain/constants.js';
import { today, fd } from '../domain/schedule.js';

const sorted = s => Object.values(s.lessons || {}).sort((a, b) => b.date.localeCompare(a.date));

export function tLessons() {
  const s = stu();
  if (S.v.les) return editor(s);
  const ls = sorted(s);
  $('#tb').innerHTML = `<section><div class="top2" style="margin-top:12px"><h2 style="margin:0">Уроки</h2><span style="flex:1"></span><button class="p" ${act('newLesson')}>+ Новый урок</button></div>
  <p class="hint">Отметьте урок «Проведён», и занятие спишется из абонемента. Отчёт можно опубликовать ученику: он увидит разделы с пометкой «видно ученику» и сможет написать мини-рефлексию.</p>
  ${ls.length ? ls.map(l => `<div class="lcard"><h3>${esc(l.title || 'Урок')} · ${fd(l.date)}</h3>
    <div style="margin:6px 0"><span class="chip ${l.status === 'held' ? 'ok' : ''}">${l.status === 'held' ? 'проведён' : 'запланирован'}</span> <span class="chip">${l.published ? 'отчёт опубликован' : 'отчёт не опубликован'}</span> ${l.reflection ? '<span class="chip ok">есть рефлексия</span>' : ''}</div>
    <button class="s" ${act('editLesson', l.id)}>Открыть</button></div>`).join('') : '<p class="hint">Уроков пока нет.</p>'}</section>`;
}

function editor(s) {
  const id = S.v.les, l = id === 'new' ? { date: today(), title: '', status: 'planned', published: false, report: {} } : s.lessons[id];
  const asgs = Object.entries(s.asg).filter(([, a]) => a.D.lid === id);
  const refl = l.reflection;
  $('#tb').innerHTML = `<section><div class="top2" style="margin-top:12px"><button class="l" ${act('cancelLesson')}>← К урокам</button><h2 style="margin:0">${id === 'new' ? 'Новый урок' : 'Урок'}</h2></div>
  <div class="two"><div class="fld"><label class="f" for="ldate">Дата</label><input type="date" id="ldate" value="${esc(l.date)}"></div><div class="fld"><label class="f" for="ltitle">Тема</label><input type="text" id="ltitle" value="${esc(l.title)}" placeholder="Например, Travel vocabulary"></div></div>
  <div class="two"><div class="fld"><label class="f" for="lstatus">Статус</label><select id="lstatus"><option value="planned" ${l.status === 'planned' ? 'selected' : ''}>Запланирован</option><option value="held" ${l.status === 'held' ? 'selected' : ''}>Проведён (списать занятие)</option></select></div>
  <div class="fld"><label class="f">Ученику</label><label class="inl"><input type="checkbox" id="lpub" ${l.published ? 'checked' : ''}> Опубликовать отчёт и открыть рефлексию</label></div></div>
  <h3>Отчёт по уроку</h3><div id="lform">${formHtml(S.data.report, l.report || {}, { showVisibility: true })}</div>
  <div class="acts"><button class="p" ${act('saveLesson')}>Сохранить</button>${id !== 'new' ? `<button ${act('delLesson', id)}>Удалить урок</button>` : ''}</div></section>
  ${id !== 'new' ? `<section><h3>Рефлексия ученика</h3>${refl ? S.data.reflect.map(d => { const v = showValue(d, refl.answers[d.key]); return v ? `<div class="fld"><b>${esc(d.label)}</b><div class="wr">${esc(v)}</div></div>` : ''; }).join('') : '<p class="hint">Ученик пока не заполнил рефлексию (она доступна после публикации отчёта).</p>'}
  ${['class', 'home', ''].map(role => { const L2 = asgs.filter(([, a]) => (a.D.role || '') === role); return L2.length || role ? `<h3>${role ? ROLES[role].ru : 'Прочие задания'}</h3>${L2.length ? L2.map(([aid, a]) => `<div class="hint">${esc(a.D.title || 'Задание')} · ${a.D.kind === 'html' ? 'HTML' : 'слова'} · <a href="${esc(linkA(s, aid))}" target="_blank" rel="noopener noreferrer">открыть</a></div>`).join('') : '<p class="hint">Пока нет.</p>'}` : ''; }).join('')}
  <div class="fld"><label class="f" for="libsel">Добавить из библиотеки</label><select id="libsel"><option value="">—</option>${S.data.libs.map(x => `<option value="${esc(x.id)}">${esc(x.title)} (${x.kind === 'html' ? 'HTML' : 'набор слов'})</option>`).join('')}</select></div>
  <div class="acts"><button ${act('lessonAddLib', 'class')}>В классную работу</button><button ${act('lessonAddLib', 'home')}>В домашнюю работу</button></div>
  <div class="acts"><button ${act('makeAsg', id, 'class')}>Новое задание (классная)</button><button ${act('makeAsg', id, 'home')}>Новое задание (домашняя)</button></div></section>` : ''}`;
}

export const lessonActions = {
  newLesson: () => { S.v.les = 'new'; S.render(); },
  editLesson: (el, id) => { S.v.les = id; S.render(); },
  cancelLesson: () => { S.v.les = null; S.render(); },
  saveLesson: async () => {
    const s = stu(), id = S.v.les;
    const lesson = { id: id === 'new' ? undefined : id, date: $('#ldate').value, title: $('#ltitle').value, status: $('#lstatus').value, published: $('#lpub').checked, report: readForm($('#lform'), S.data.report) };
    const r = await call('t.saveLesson', { sid: s.id, lesson });
    s.lessons[r.lesson.id] = Object.assign({}, r.lesson, { reflection: (s.lessons[r.lesson.id] || {}).reflection });
    s.packs = r.packs;
    toast(r.warn || 'Урок сохранён'); S.v.les = r.lesson.id; S.render();
  },
  delLesson: async (el, id) => {
    if (!confirm('Удалить урок и рефлексию ученика к нему?')) return;
    const s = stu(), r = await call('t.delLesson', { sid: s.id, lid: id });
    delete s.lessons[id]; s.packs = r.packs; S.v.les = null; S.render();
  },
  lessonAddLib: async (el, role) => {
    const s = stu(), libId = $('#libsel').value, les = s.lessons[S.v.les];
    if (!libId) { toast('Выберите элемент библиотеки'); return; }
    await call('t.assignLib', { libId, sids: [s.id], role, lid: S.v.les, date: les.date, toDict: role === 'home' });
    toast('Добавлено'); await refresh();
  },
  makeAsg: (el, id, role) => {
    const s = stu(), l = s.lessons[id];
    S.dr[s.id] = Object.assign({}, S.dr[s.id], { lid: id, title: l.title, date: l.date, role: role || '' });
    S.v.tab = 'new'; S.render();
  }
};
