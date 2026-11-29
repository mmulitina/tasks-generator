// Карточки слов. Озвучка и транскрипция: Free Dictionary API, запасной вариант: голос устройства.
import { $, esc } from '../core/util.js';
import { S, save } from './state.js';
import { act, onEnter } from '../core/ui.js';
import { AC, info, speak } from '../core/audio.js';

export async function prefetch() {
  for (const w of S.W) { await info(w.w); if (S.tab === 'cards') { const e = $('#ipa'); if (e) e.textContent = (AC[S.W[S.ci].w] || {}).ipa || ''; } }
}

export function rCards() {
  const w = S.W[S.ci], k = S.A.known.includes(S.ci);
  $('#p-cards').innerHTML = `<div class="fc" tabindex="0" ${act('flip')} ${onEnter('flip')}><div class="fi">
 <div class="ff"><div class="cw">${esc(w.w)}</div><div class="ipa" id="ipa">${esc((AC[w.w] || {}).ipa || '')}</div><button class="snd" aria-label="Play pronunciation" ${act('say')}>▶</button></div>
 <div class="ff bk"><div class="ct">${esc(w.t)}</div>${w.e ? `<div class="ce">${esc(w.e)}</div>` : ''}</div></div></div>
 <div class="row"><button class="btn" ${act('mv', -1)} aria-label="Previous card">←</button><span class="mut">${S.ci + 1} / ${S.W.length}</span><button class="btn" ${act('mv', 1)} aria-label="Next card">→</button></div>
 <div class="row"><button class="btn ${k ? 'on' : ''}" ${act('known')}>${k ? 'Known ✓' : 'Mark as known'}</button></div>
 <p class="qt" style="margin-top:18px">Tap the card to see the translation. Audio: Free Dictionary API.</p>`;
}
export const cardActions = {
  flip: el => { const c = el.closest('.fc'); if (c) c.classList.toggle('fl'); },
  say: (el) => { const f = el.closest('.fc'); speak(S.W[S.ci].w); if (f) f.classList.remove('fl'); },
  mv: (el, d) => { S.ci = (S.ci + d + S.W.length) % S.W.length; rCards(); },
  known: el => { const k = S.A.known.indexOf(S.ci); k >= 0 ? S.A.known.splice(k, 1) : S.A.known.push(S.ci); save(); rCards(); }
};
