// Проверка: оценки творческих ответов, «засчитать» для ошибок ввода, комментарии. Сохраняется автоматически.
import { $, esc, toast } from '../core/util.js';
import { act, onInput, onChange } from '../core/ui.js';
import { S, stu, call, later, rvD } from './state.js';
import { STAGES } from '../domain/constants.js';
import { pst } from '../domain/stats.js';
import { fd } from '../domain/schedule.js';

const asg = () => stu().asg[S.v.aid];
const rv = a => (a.review = a.review || { m: {}, a: {}, c: {}, g: '' });
const persist = () => { const a = asg(), aid = S.v.aid; later('rev' + aid, () => call('t.saveReview', { aid, review: a.review })); };

function htmlReview(a) {
  const rv0 = rv(a), rs = (a.snap && a.snap.results) || [], h = rv0.h || {};
  $('#tb').innerHTML = `<section><div class="top2" style="margin-top:12px"><button class="l" ${act('toAsg')}>← К заданиям</button><h3 style="margin:0">${esc(a.D.title || 'Упражнение')} · HTML</h3></div></section>
  <section><h3>Попытки ученика</h3>${rs.length ? '<table><tr><th>Когда</th><th>Результат</th><th>Комментарий упражнения</th></tr>' + rs.slice().reverse().map(r => `<tr><td>${new Date(r.at).toLocaleString('ru-RU')}</td><td>${r.max > 0 ? r.score + ' / ' + r.max : 'отмечено «готово»'}</td><td>${esc(r.detail || '')}</td></tr>`).join('') + '</table>' : '<p class="hint">Ученик ещё не отправлял результат.</p>'}
  <h3>Поставить балл вручную</h3><p class="hint">Нужно, если упражнение не отправляет результат само. Балл попадёт в статистику ученика.</p><div class="ad"><input type="number" id="hs" min="0" placeholder="Баллов" value="${h.score ?? ''}" ${onInput('setHtml')}><span>из</span><input type="number" id="hm" min="1" placeholder="Максимум" value="${h.max ?? ''}" ${onInput('setHtml')}></div>
  <label class="f">Комментарий ученику</label><textarea ${onInput('setGen')}>${esc(rv0.g || '')}</textarea></section>`;
}

export function tRev() {
  const s = stu(), a = asg();
  if (a && a.D.kind === 'html') return htmlReview(a);
  if (!a || !a.snap) { $('#tb').innerHTML = '<section><p>Результатов по этому заданию пока нет.</p></section>'; return; }
  const r = rv(a), D = rvD(a), mkn = { ok: 'Верно', half: 'Частично', bad: 'Ошибки' };
  let h = `<section><div class="top2" style="margin-top:12px"><button class="l" ${act('toAsg')}>← К заданиям</button><h3 style="margin:0">${esc(D.title || 'Задание')} · ${fd(D.date)}</h3></div><p class="hint">Отметьте творческие ответы, засчитайте верные варианты, которых нет в ключе, и напишите комментарии. Всё сохраняется автоматически, ученик видит проверку на своей странице.</p></section>`;
  [0, 1, 2].forEach(k => {
    const st = pst(D, a.snap, k); if (!st) return;
    const wr = st.log.filter(l => !l.o0 && l.given && ['ty', 'ga', 'sc', 'so'].includes(l.t));
    h += `<section><h3>Практика ${k + 1} · ${STAGES[k].nr}</h3><p class="hint">${st.fin ? 'Завершена ' + new Date(st.fin).toLocaleDateString('ru-RU') : 'Не завершена'} · заданий ${st.done} из ${st.n} · точность ${st.acc}%${st.score != null ? ' · творческие ' + st.score + '%' : ''}</p>` +
      (wr.length ? '<h3 style="font-size:17px">Ошибки в ответах с вводом</h3>' + wr.map(l => { const key = k + ':' + l.qx, w = D.words[l.i]; return `<div class="rw"><div class="t"><b>${esc(l.given)}</b> <span class="mut">→ ${esc(l.t === 'so' ? w.e : w.w)}</span></div><label><input type="checkbox" ${r.a[key] ? 'checked' : ''} ${onChange('setAcc', key)}> засчитать</label></div>`; }).join('') : '') +
      (st.man.length ? '<h3 style="font-size:17px">Творческие ответы</h3>' + st.man.map(m => { const key = k + ':' + m.x, c = r.m[key] || {}; return `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><b>${esc(m.p)}</b><div class="wr">${esc(m.a.trim() || '(не заполнено)')}</div><div class="mk">${['ok', 'half', 'bad'].map(x => `<button class="s ${c.k === x ? 'on' : ''}" ${act('setMk', key, x)}>${mkn[x]}</button>`).join('')}</div><input type="text" placeholder="Комментарий к ответу" value="${esc(c.n || '')}" ${onInput('setNote', key)}></div>`; }).join('') : '') +
      `<label class="f">Общий комментарий к практике</label><textarea style="min-height:70px" ${onInput('setCom', k)}>${esc((r.c || {})[k] || '')}</textarea></section>`;
  });
  h += `<section><label class="f">Итоговый комментарий ученику</label><textarea ${onInput('setGen')}>${esc(r.g || '')}</textarea><div class="acts"><button ${act('openRep', S.v.aid)}>Отчёт (PDF)</button></div></section>`;
  $('#tb').innerHTML = h;
}

export const reviewActions = {
  setMk: (el, key, k) => {
    const r = rv(asg()), c = r.m[key] || { n: '' };
    c.k = c.k === k ? '' : k; r.m[key] = c;
    el.parentElement.querySelectorAll('button').forEach(b => b.classList.remove('on'));
    if (c.k) el.classList.add('on');
    persist();
  },
  setNote: (el, key) => { const r = rv(asg()), c = r.m[key] || { k: '' }; c.n = el.value; r.m[key] = c; persist(); },
  setAcc: (el, key) => { const r = rv(asg()); if (el.checked) r.a[key] = 1; else delete r.a[key]; persist(); },
  setCom: (el, k) => { rv(asg()).c[k] = el.value; persist(); },
  setGen: el => { rv(asg()).g = el.value; persist(); },
  setHtml: () => {
    const r = rv(asg()), sc = $('#hs').value, mx = $('#hm').value;
    if (mx && Number(mx) > 0) r.h = { score: Number(sc) || 0, max: Number(mx), at: Date.now() }; else delete r.h;
    persist();
  }
};
