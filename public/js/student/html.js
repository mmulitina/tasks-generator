// HTML-упражнение из библиотеки: показывается в изолированном iframe, результат приходит через WT.report().
import { $, esc, toast } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { act } from '../core/ui.js';
import { S, syncSessions } from './state.js';
import { pc } from '../domain/stats.js';

let bound = false;

function results() {
  const rs = (S.A && S.A.results) || [];
  $('#hres').innerHTML = rs.length ? '<h3>Your results</h3>' + rs.slice().reverse().map(r => `<div class="tl"><b>${r.max > 0 ? `${r.score} / ${r.max} (${pc(r.score, r.max)}%)` : 'Marked as done'}</b><span>${new Date(r.at).toLocaleString('en-GB')}${r.detail ? ' · ' + esc(r.detail) : ''}</span></div>`).join('') : '<p class="mut">Finish the exercise to see your result here.</p>';
}
async function send(result) {
  try {
    const r = await rpc('s.htmlResult', { tok: S.tok, aid: S.aid, result });
    S.A = r.snap; syncSessions(); results();
    toast(result.max > 0 ? 'Result saved: ' + result.score + ' / ' + result.max : 'Marked as done');
  } catch (e) { toast('Could not save the result. Please try again.'); }
}

export async function rHtml() {
  $('#p-html').innerHTML = `<div class="hbar"><span class="mut">Complete the exercise below. Your result is saved automatically.</span><button class="btn s" ${act('htmlDone')}>I’m done</button></div><iframe id="hf" class="hframe" sandbox="allow-scripts allow-popups allow-forms" title="Exercise"></iframe><div id="hres"></div>`;
  results();
  if (!bound) {
    bound = true;
    addEventListener('message', ev => {
      const f = $('#hf');
      if (!f || ev.source !== f.contentWindow) return; // принимаем только от нашего iframe
      const d = ev.data;
      if (d && d.wt === 1 && d.type === 'result') send({ score: d.score, max: d.max, ms: d.ms, detail: d.detail });
    });
  }
  try { const { t } = await rpc('s.pageTicket', { tok: S.tok, aid: S.aid }); $('#hf').src = '/api/page?t=' + encodeURIComponent(t); }
  catch (e) { $('#hres').insertAdjacentHTML('beforebegin', '<p class="intro">This exercise is not available right now.</p>'); }
}
export const htmlActions = { htmlDone: () => { if (confirm('Mark this exercise as done?')) send({ score: 0, max: 0 }); } };
