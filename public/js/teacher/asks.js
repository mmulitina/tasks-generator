// Вопросы ученика преподавателю (из заданий и из кабинета) и ваши ответы.
import { $, esc, toast } from '../core/util.js';
import { act } from '../core/ui.js';
import { S, stu, call } from './state.js';

export const unanswered = s => (s.questions || []).filter(q => !q.answer).length;

export function tAsks() {
  const s = stu(), qs = (s.questions || []).slice().sort((a, b) => (Number(!!a.answer) - Number(!!b.answer)) || b.at - a.at);
  $('#tb').innerHTML = `<section><h2>Вопросы ученика</h2>${qs.length ? qs.map(q => `<div class="lcard"><div class="hint">${new Date(q.at).toLocaleString('ru-RU')}${q.ctx ? ' · ' + esc(q.ctx) : ''}</div><div class="wr">${esc(q.text)}</div>
    <textarea id="ans_${esc(q.id)}" style="min-height:70px" placeholder="Ваш ответ">${esc(q.answer ? q.answer.text : '')}</textarea><div class="acts" style="margin-top:6px"><button class="s p" ${act('askSend', q.id)}>${q.answer ? 'Обновить ответ' : 'Ответить'}</button>${q.answer ? '<span class="chip ok">отвечено</span>' : '<span class="chip w">ждёт ответа</span>'}</div></div>`).join('') : '<p class="hint">Вопросов пока нет. Ученик задаёт их кнопкой «Ask teacher» в заданиях и в кабинете.</p>'}</section>`;
}
export const asksActions = {
  askSend: async (el, qid) => {
    const s = stu(), text = $('#ans_' + qid).value;
    const r = await call('t.answer', { sid: s.id, qid, text });
    const q = s.questions.find(x => x.id === qid); if (q) q.answer = r.answer;
    toast('Ответ сохранён'); S.render();
  }
};
