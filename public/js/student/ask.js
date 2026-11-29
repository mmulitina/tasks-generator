// «Спросить у преподавателя»: вопрос из задания или из кабинета. Ответ приходит во вкладку Questions.
import { $, esc, toast } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { S } from './state.js';
import { byId } from '../domain/tasks.js';
import { act } from '../core/ui.js';

/** Где находится ученик: попадает в вопрос, чтобы преподаватель видел контекст. */
export function currentCtx() {
  if (S.mode !== 'asg' || !S.D) return '';
  let c = S.D.title || 'Assignment';
  const q = S.view === 'task' && S.queue[S.qi];
  if (q && byId[q.t]) c += ` · Practice ${S.cur + 1} · ${byId[q.t].en} · task ${S.qi + 1}`;
  return c.slice(0, 160);
}

export const askActions = {
  ask: () => {
    const ctx = currentCtx();
    document.body.insertAdjacentHTML('beforeend', `<div class="modal" id="askm"><div class="mbox" role="dialog" aria-label="Ask your teacher"><h3>Ask your teacher</h3>${ctx ? `<p class="sm">About: ${esc(ctx)}</p>` : ''}<textarea class="ans" id="asktxt" maxlength="1000" placeholder="Write your question…"></textarea><div class="row"><button class="btn" ${act('closeAsk')}>Cancel</button><button class="btn p" ${act('sendAsk')}>Send</button></div></div></div>`);
    $('#asktxt').focus();
  },
  closeAsk: () => { const m = $('#askm'); if (m) m.remove(); },
  sendAsk: async () => {
    const text = $('#asktxt').value.trim();
    if (!text) return;
    try {
      const r = await rpc('s.ask', { tok: S.tok, aid: S.aid, ctx: currentCtx(), text });
      S.cab.questions.push(r.q); askActions.closeAsk(); toast('Sent! Your teacher will reply in the Questions tab.');
    } catch (e) { toast(e.status === 429 ? 'Too many questions today. Please try again tomorrow.' : 'Could not send. Please try again.'); }
  },
  askGeneral: async el => {
    const t = $('#qtext'); const text = t.value.trim();
    if (!text) return;
    try { const r = await rpc('s.ask', { tok: S.tok, aid: '', ctx: '', text }); S.cab.questions.push(r.q); t.value = ''; rAsk(); toast('Sent!'); }
    catch (e) { toast('Could not send. Please try again.'); }
  }
};

export function rAsk() {
  const qs = S.cab.questions.slice().sort((a, b) => b.at - a.at);
  $('#p-ask').innerHTML = `<div class="lc"><h3>Ask a question</h3><textarea class="ans" id="qtext" maxlength="1000" placeholder="Anything you’d like to ask your teacher…"></textarea><div class="row"><button class="btn p" ${act('askGeneral')}>Send</button></div></div>` +
    (qs.length ? qs.map(q => `<div class="lc"><div class="sm">${new Date(q.at).toLocaleDateString('en-GB')}${q.ctx ? ' · ' + esc(q.ctx) : ''}</div><div class="wr">${esc(q.text)}</div>${q.answer ? `<div class="fbk"><b>Teacher:</b> ${esc(q.answer.text)}</div>` : '<span class="chip2">waiting for a reply</span>'}</div>`).join('') : '<p class="intro">Your questions and your teacher’s replies will appear here.</p>');
}
