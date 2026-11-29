// Печатный отчёт по заданию (кнопка «Сохранить в PDF» открывает печать браузера).
import { $, esc, fmt, pc } from '../core/util.js';
import { act } from '../core/ui.js';
import { S, stu, rvD } from './state.js';
import { STAGES, LEVELS } from '../domain/constants.js';
import { TASKS, byId } from '../domain/tasks.js';
import { pst } from '../domain/stats.js';
import { fd, addDays, recDate } from '../domain/schedule.js';

function htmlRep(s, a) {
  const D = rvD(a), rs = (a.snap && a.snap.results) || [], h = D.review && D.review.h;
  $('#tb').innerHTML = `<div class="acts noprint"><button class="l" ${act('toAsg')}>← К заданиям</button><button class="p" ${act('print')}>Сохранить в PDF</button></div>
  <section id="rep"><h2>${esc(s.name)} · ${esc(D.title || 'Упражнение')}</h2><p class="hint">HTML-упражнение · ${fd(D.date)}</p>
  <table><tr><th>Когда</th><th>Результат</th><th>%</th></tr>${rs.map(r => `<tr><td>${new Date(r.at).toLocaleString('ru-RU')}</td><td>${r.max > 0 ? r.score + ' / ' + r.max : 'готово'}</td><td>${r.max > 0 ? pc(r.score, r.max) + '%' : '—'}</td></tr>`).join('')}${h ? `<tr><td>Оценка преподавателя</td><td>${h.score} / ${h.max}</td><td>${pc(h.score, h.max)}%</td></tr>` : ''}</table>
  ${D.review && D.review.g ? `<h3>Комментарий</h3><div class="wr">${esc(D.review.g)}</div>` : ''}</section>`;
}

export function tRep() {
  if (stu().asg[S.v.aid].D.kind === 'html') return htmlRep(stu(), stu().asg[S.v.aid]);
  const s = stu(), a = s.asg[S.v.aid], D = rvD(a), ps = [0, 1, 2].map(k => pst(D, a.snap, k)).filter(Boolean), wa = {}, ty = {};
  ps.forEach(p => {
    Object.entries(p.ws).forEach(([w, [o, n]]) => { const x = (wa[w] = wa[w] || [0, 0]); x[0] += o; x[1] += n; });
    Object.entries(p.ty).forEach(([t, [o, n]]) => { const x = (ty[t] = ty[t] || [0, 0]); x[0] += o; x[1] += n; });
  });
  const weak = Object.entries(wa).filter(([, [o, n]]) => o < n).sort((x, y) => (y[1][1] - y[1][0]) - (x[1][1] - x[1][0])).map(e => e[0]);
  const tot = ps.reduce((q, p) => q + p.tot, 0), ok = ps.reduce((q, p) => q + p.ok, 0), ms = ps.reduce((q, p) => q + p.ms, 0);
  const ts = Object.entries(ty).filter(([, [o, n]]) => n >= 2).map(([t, [o, n]]) => ({ t, acc: pc(o, n) })).sort((x, y) => y.acc - x.acc);
  const name = t => (byId[t] ? byId[t].ru : t), concl = [];
  if (ts.length > 1 && ts[0].acc !== ts[ts.length - 1].acc) { concl.push('Лучше всего получились: «' + name(ts[0].t) + '» (' + ts[0].acc + '%).'); concl.push('Сложнее всего: «' + name(ts[ts.length - 1].t) + '» (' + ts[ts.length - 1].acc + '%).'); }
  if (weak.length) concl.push('Слова для повторения: ' + weak.slice(0, 6).join(', ') + '.');
  if (ps.length > 1 && ps[ps.length - 1].acc > ps[0].acc) concl.push('Точность выросла от первой практики к последней: ' + ps[0].acc + '% → ' + ps[ps.length - 1].acc + '%.');
  const near = ps.flatMap(p => p.log).filter(l => l.near).length;
  if (near) concl.push('Почти верных ответов (опечатка в 1–2 буквах): ' + near + '.');
  if (tot > 4 && ms / tot > 20000) concl.push('Среднее время на задание больше 20 секунд.');
  const rv = D.review || {}, les = D.lid && s.lessons[D.lid];
  $('#tb').innerHTML = `<div class="acts noprint"><button class="l" ${act('toAsg')}>← К заданиям</button><button class="p" ${act('print')}>Сохранить в PDF</button></div>
  <section id="rep"><h2>${esc(s.name)} · ${esc(D.title || 'Задание')}</h2><p class="hint">Урок ${fd(D.date)} · уровень: ${LEVELS[D.level] ? LEVELS[D.level].ru : '—'} · слов: ${D.words.length}${les ? ' · ' + esc(les.title) : ''}</p>
  <div class="kp"><div><b>${pc(ok, tot)}%</b><span>точность (${ok} из ${tot})</span></div><div><b>${fmt(ms)}</b><span>время практики</span></div><div><b>${tot ? fmt(ms / tot) : '—'}</b><span>на одно задание</span></div></div>
  <h3>Практики</h3><table><tr><th>№</th><th>Этап</th><th>Рекомендовано</th><th>Завершена</th><th>Точность</th><th>Заданий</th><th>Творческие</th></tr>${ps.map(p => `<tr><td>${p.k + 1}</td><td>${STAGES[p.k].nr}</td><td>${fd(recDate(D, p.k))}</td><td>${p.fin ? new Date(p.fin).toLocaleDateString('ru-RU') : '—'}</td><td>${p.acc}%</td><td>${p.done}/${p.n}</td><td>${p.score != null ? p.score + '%' : '—'}</td></tr>`).join('')}</table>
  <h3>Выводы</h3><ul>${(concl.length ? concl : ['Недостаточно данных для выводов.']).map(c => `<li>${esc(c)}</li>`).join('')}</ul>
  <h3>По типам заданий</h3><table><tr><th>Тип</th><th>Верно</th><th>%</th></tr>${Object.entries(ty).map(([t, [o, n]]) => `<tr><td>${esc(name(t))}</td><td>${o}/${n}</td><td>${pc(o, n)}%</td></tr>`).join('')}</table>
  <h3>По словам</h3><table><tr><th>Слово</th><th>Перевод</th>${ps.map(p => `<th>Пр. ${p.k + 1}</th>`).join('')}</tr>${D.words.map(w => `<tr><td>${esc(w.w)}</td><td>${esc(w.t)}</td>${ps.map(p => { const x = p.ws[w.w]; return `<td class="${x && x[0] < x[1] ? 'r' : ''}">${x ? x[0] + '/' + x[1] : '—'}</td>`; }).join('')}</tr>`).join('')}</table>
  ${ps.some(p => p.man.length) ? '<h3>Творческие ответы</h3>' + ps.map(p => p.man.map(m => `<div><b>Пр. ${p.k + 1}: ${esc(m.p)}</b><div class="wr">${esc(m.a.trim() || '(не заполнено)')}</div>${m.r && (m.r.k || m.r.n) ? `<p class="hint">Оценка: ${({ ok: 'верно', half: 'частично', bad: 'ошибки' })[m.r.k] || '—'}${m.r.n ? ' · ' + esc(m.r.n) : ''}</p>` : ''}</div>`).join('') + (p.c ? `<p><b>Комментарий (пр. ${p.k + 1}):</b> ${esc(p.c)}</p>` : '')).join('') : ''}
  ${rv.g ? `<h3>Итоговый комментарий</h3><div class="wr">${esc(rv.g)}</div>` : ''}</section>`;
}

export const reportActions = { print: () => window.print() };
