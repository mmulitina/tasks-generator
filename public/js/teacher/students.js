// Список учеников, оболочка страницы ученика с вкладками и вкладка «Обзор».
import { $, esc, pc, fmt, toast } from '../core/util.js';
import { act, onEnter } from '../core/ui.js';
import { trend } from '../core/charts.js';
import { S, stu, curPack, left, linkS, sessionsOf, copy, call, refresh } from './state.js';
import { fd } from '../domain/schedule.js';
import { tProfile } from './profile.js';
import { tDict } from './tdict.js';
import { tRoad } from './road.js';
import { tAsks, unanswered } from './asks.js';
import { tLessons } from './lessons.js';
import { tSub } from './subscription.js';
import { tAsg, tNew } from './assignments.js';
import { tRev } from './review.js';
import { tRep } from './report.js';

export function rList() {
  const all = Object.values(S.data.students), act1 = all.filter(s => !s.archived), arch = all.filter(s => s.archived);
  const card = s => {
    const p = curPack(s), l = left(p), sm = sessionsOf(s), acc = pc(sm.reduce((a, x) => a + x.ok, 0), sm.reduce((a, x) => a + x.tot, 0)), last = sm.length ? Math.max(...sm.map(x => x.fin)) : 0;
    const refl = Object.values(s.lessons || {}).filter(x => x.reflection).length;
    return `<button class="scd" ${act('openS', s.id)}><b>${esc(s.name)}</b><span class="chip ${l !== null && l <= 1 ? 'w' : ''}">${l === null ? 'нет абонемента' : 'осталось занятий: ' + l}</span><small>Заданий: ${Object.keys(s.asg).length} · практик: ${sm.length}${sm.length ? ' · точность ' + acc + '%' : ''} · рефлексий: ${refl}${unanswered(s) ? ' · вопросов: ' + unanswered(s) : ''}</small><small>${last ? 'Активность: ' + new Date(last).toLocaleDateString('ru-RU') : 'Активности пока нет'}</small></button>`;
  };
  $('#app').innerHTML = `<div class="top2"><h2 style="margin:0">Ученики</h2><span style="flex:1"></span><button class="l" ${act('refresh')}>Обновить</button><button class="l" ${act('toLib')}>Библиотека</button><button class="l" ${act('toSettings')}>Настройки</button><button class="l" ${act('logout')}>Выйти</button></div>
  ${S.data.unreadable ? `<section><p><b>Внимание:</b> в базе найдено записей, которые не удаётся прочитать: ${S.data.unreadable}. Обычно это остатки старой версии или данные под другим ключом шифрования. Подключите чистую базу или очистите текущую (см. README), иначе эти записи останутся недоступными.</p></section>` : ''}
  <section><div class="ad"><input type="text" id="nn" placeholder="Имя или псевдоним (без фамилии и контактов)" ${onEnter('addS')}><button class="p" ${act('addS')}>Добавить ученика</button></div><p class="hint">Не вводите фамилии и контакты: личных данных в системе быть не должно.</p>${S.data.baseUrl ? '' : `<p class="hint">Ссылки учеников строятся от адреса, по которому открыт этот кабинет (${esc(location.origin)}). Он должен быть публичным адресом проекта (Production). Иначе ученики увидят окно входа Vercel. Чтобы это исключить, задайте переменную PUBLIC_BASE_URL (см. README).</p>`}</section>
  <div class="cg">${act1.length ? act1.map(card).join('') : '<p class="hint">Пока нет учеников. Добавьте первого.</p>'}</div>
  ${arch.length ? `<section><h3>Архив</h3><div class="cg">${arch.map(card).join('')}</div></section>` : ''}`;
}

export function rStu() {
  const s = stu(), tabs = [['ov', 'Обзор'], ['profile', 'Профиль'], ['lessons', 'Уроки'], ['dict', 'Словарь'], ['road', 'Маршрут'], ['ask', 'Вопросы' + (unanswered(s) ? ' (' + unanswered(s) + ')' : '')], ['sub', 'Абонемент'], ['asg', 'Задания'], ['new', 'Новое задание']];
  const on = k => S.v.tab === k || (k === 'asg' && ['rev', 'rep'].includes(S.v.tab));
  $('#app').innerHTML = `<div class="top2"><button class="l" ${act('toList')}>← Все ученики</button><h2 style="margin:0">${esc(s.name)}${s.archived ? ' <span class="chip">архив</span>' : ''}</h2><span style="flex:1"></span><button class="l" ${act('refresh')}>Обновить</button><button class="l" ${act('copyLink', s.id)}>Ссылка ученика</button></div>
  <div class="tabs">${tabs.map(([k, n]) => `<button class="${on(k) ? 'on' : ''}" ${act('tab', k)}>${n}</button>`).join('')}</div><div id="tb"></div>`;
  ({ ov: tOv, profile: tProfile, lessons: tLessons, dict: tDict, road: tRoad, ask: tAsks, sub: tSub, asg: tAsg, new: tNew, rev: tRev, rep: tRep })[S.v.tab]();
}

function tOv() {
  const s = stu(), sm = sessionsOf(s).sort((a, b) => a.fin - b.fin), ok = sm.reduce((a, x) => a + x.ok, 0), tot = sm.reduce((a, x) => a + x.tot, 0), ms = sm.reduce((a, x) => a + x.ms, 0), wa = {};
  sm.forEach(x => Object.entries(x.ws || {}).forEach(([w, [o, n]]) => { const a = (wa[w] = wa[w] || [0, 0]); a[0] += o; a[1] += n; }));
  const weak = Object.entries(wa).filter(([, [o, n]]) => o / n < 0.6).map(e => e[0]), l = left(curPack(s));
  const lessons = Object.values(s.lessons || {}), refl = lessons.filter(x => x.reflection).sort((a, b) => b.reflection.at - a.reflection.at);
  const conf = lessons.filter(x => x.reflection && x.reflection.answers.confidence).sort((a, b) => a.date.localeCompare(b.date)).slice(-8);
  $('#tb').innerHTML = `<section><div class="kp"><div><b>${Object.keys(s.asg).length}</b><span>заданий выдано</span></div><div><b>${lessons.filter(x => x.status === 'held').length}</b><span>уроков проведено</span></div><div><b>${sm.length}</b><span>практик завершено</span></div><div><b>${tot ? pc(ok, tot) + '%' : '—'}</b><span>общая точность</span></div><div><b>${Math.round(ms / 6e4)} мин</b><span>время практики</span></div><div><b>${l === null ? '—' : l}</b><span>занятий в абонементе</span></div></div>
  <h3>Точность по практикам</h3>${trend(sm.slice(-12).map(x => ({ v: x.acc, l: fd(x.date).slice(0, 5) + '·' + (x.k < 3 ? x.k + 1 : 'упр') })), 'Данных пока нет.')}
  <h3>Уверенность ученика после уроков (из рефлексии, 1–5)</h3>${trend(conf.map(x => ({ v: x.reflection.answers.confidence * 20, l: fd(x.date).slice(0, 5) })), 'Рефлексий с оценкой пока нет.')}
  <h3>Слова, которые стоит повторить</h3>${weak.length ? `<div class="wd">${weak.map(w => `<span>${esc(w)}</span>`).join('')}</div>` : '<p class="hint">Пока нет данных или ошибок.</p>'}</section>
  ${refl.length ? `<section><h3>Последние рефлексии</h3>${refl.slice(0, 3).map(x => `<div class="lcard"><b>${esc(x.title || 'Урок')} · ${fd(x.date)}</b>${S.data.reflect.filter(d => x.reflection.answers[d.key] !== undefined && x.reflection.answers[d.key] !== '').map(d => `<div class="hint"><b>${esc(d.label)}</b>: ${esc(Array.isArray(x.reflection.answers[d.key]) ? x.reflection.answers[d.key].join(', ') : x.reflection.answers[d.key])}</div>`).join('')}</div>`).join('')}</section>` : ''}
  <section><h3>Управление</h3><div class="acts" style="margin-top:6px"><button ${act('rotate', s.id)}>Выдать новую ссылку</button><button ${act('archive', s.id)}>${s.archived ? 'Вернуть из архива' : 'Отправить в архив'}</button><button ${act('exportS', s.id)}>Скачать данные ученика</button><button ${act('delS', s.id)}>Удалить ученика</button></div><p class="hint">Новая ссылка отключает старую. Архив закрывает ученику доступ, данные сохраняются. Удаление необратимо.</p></section>`;
}

export const studentActions = {
  refresh: () => refresh().then(() => toast('Обновлено')),
  toList: () => { S.v = { page: 'list' }; S.render(); },
  toSettings: () => { S.v = { page: 'settings' }; S.render(); },
  openS: (el, id) => { S.v = { page: 'stu', sid: id, tab: 'ov' }; S.render(); },
  tab: (el, k) => { S.v.tab = k; S.render(); },
  copyLink: (el, id) => copy(linkS(S.data.students[id])),
  addS: async () => {
    const n = $('#nn').value.trim(); if (!n) return;
    const r = await call('t.addStudent', { name: n });
    S.data.students[r.s.id] = Object.assign({}, r.s, { asg: {}, lessons: {} });
    S.v = { page: 'stu', sid: r.s.id, tab: 'profile' }; S.render();
  },
  rotate: async (el, id) => {
    if (!confirm('Выдать новую ссылку? Старая перестанет работать, ученику нужно будет отправить новую.')) return;
    const r = await call('t.rotateLink', { sid: id }); S.data.students[id].token = r.token; copy(linkS(S.data.students[id]));
  },
  archive: async (el, id) => { const s = S.data.students[id]; const r = await call('t.updateStudent', { sid: id, patch: { archived: !s.archived } }); s.archived = r.s.archived; S.render(); },
  delS: async (el, id) => {
    const s = S.data.students[id];
    if (!confirm('Удалить ученика «' + s.name + '» со всей историей? Это необратимо.')) return;
    await call('t.delStudent', { sid: id }); delete S.data.students[id]; S.v = { page: 'list' }; S.render();
  },
  exportS: async (el, id) => {
    const { download } = await import('../core/util.js');
    const r = await call('t.export', { sid: id }); download(JSON.stringify(r, null, 2), 'student-' + id.slice(0, 6) + '.json', 'application/json');
  }
};
