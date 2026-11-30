// Выделите любое английское слово на странице (или в HTML-уроке) → «＋ Dictionary» → перевод подсказывается по API.
import { $, esc, toast } from '../core/util.js';
import { act } from '../core/ui.js';
import { info } from '../core/audio.js';
import { translate } from '../core/translate.js';
import { S } from './state.js';
import { onFrame } from './bridge.js';
import { addWordRecord, findByWord } from './dictionary.js';
import { today } from '../domain/schedule.js';

const WORD_RE = /^[A-Za-z][A-Za-z'’\- ]{0,58}$/;
let btn = null, cur = null, alts = [];
const hide = () => { if (btn) { btn.remove(); btn = null; } };
const clean = t => String(t || '').replace(/\s+/g, ' ').replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '').trim();

/** Предложение, в котором встретилось слово: для поля «Example». */
function sentence(block, word) {
  const sents = String(block || '').replace(/\s+/g, ' ').trim().split(/(?<=[.!?])\s+/);
  const hit = sents.find(s => s.toLowerCase().includes(word.toLowerCase()));
  return (hit || '').slice(0, 220);
}

function show(text, ctx, x, y) {
  const word = clean(text);
  if (!word || !WORD_RE.test(word) || word.split(' ').length > 3) { hide(); return; }
  hide();
  cur = { word, ctx };
  btn = document.createElement('button');
  btn.className = 'selbtn'; btn.textContent = '＋ Dictionary'; btn.setAttribute('data-act', 'openAdd()');
  btn.addEventListener('pointerdown', e => e.preventDefault()); // не сбрасывать выделение
  btn.style.left = Math.max(8, Math.min(innerWidth - 150, x)) + 'px';
  btn.style.top = Math.max(8, y) + 'px';
  document.body.appendChild(btn);
}

let timer;
export function initSelect() {
  document.addEventListener('selectionchange', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const s = getSelection(), text = s ? String(s).trim() : '';
      if (!text || !s.rangeCount) { hide(); return; }
      const el = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
      if (!el || el.closest('input,textarea,.modal,.selbtn')) { hide(); return; }
      const r = s.getRangeAt(0).getBoundingClientRect(), block = (el.closest('p,li,div,td,label,h1,h2,h3') || el).textContent;
      show(text, sentence(block, clean(text)), r.left + r.width / 2 - 55, r.top > 56 ? r.top - 46 : r.bottom + 8);
    }, 250);
  });
  addEventListener('scroll', hide, { passive: true });
  // выделение внутри HTML-урока приходит сообщением из iframe
  onFrame('select', (d, f) => {
    if (!d.text) { hide(); return; }
    const b = f.getBoundingClientRect(), r = d.rect || { x: 0, y: 0, w: 0, h: 0 };
    show(d.text, sentence(d.ctx, clean(d.text)), b.left + r.x + r.w / 2 - 55, b.top + r.y > 56 ? b.top + r.y - 46 : b.top + r.y + r.h + 8);
  });
}

export const selectActions = {
  openAdd: async () => {
    if (!cur) return;
    const { word, ctx } = cur; hide();
    const tags = [...new Set(S.cab.dict.map(x => x.tag).filter(Boolean))], les = S.cab.lessons.slice().sort((a, b) => b.date.localeCompare(a.date));
    const exists = findByWord(word);
    document.body.insertAdjacentHTML('beforeend', `<div class="modal" id="addm"><div class="mbox" role="dialog" aria-label="Add to dictionary"><h3>Add to dictionary</h3>${exists ? '<p class="sm">This word is already in your dictionary.</p>' : ''}
    <div class="fld"><label class="f" for="aw">Word</label><input type="text" id="aw" value="${esc(word)}" maxlength="80"></div>
    <div class="fld"><label class="f" for="atr">Translation <span class="mut" id="astat">looking up…</span></label><input type="text" id="atr" maxlength="120" placeholder="Translation"><div class="tagrow" id="alts"></div></div>
    <p class="sm" id="adef"></p>
    <div class="fld"><label class="f" for="aex">Example</label><input type="text" id="aex" value="${esc(ctx)}" maxlength="300"></div>
    <div class="fld"><label class="f" for="atag">Topic tag</label><input type="text" id="atag" list="atags" maxlength="40" value="${esc((S.D && S.D.topic) || '')}"><datalist id="atags">${tags.map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
    ${les.length ? `<div class="fld"><label class="f" for="ales">Lesson</label><select id="ales"><option value="">—</option>${les.map(l => `<option value="${esc(l.id)}">${l.date.split('-').reverse().join('.')} · ${esc(l.title || 'Lesson')}</option>`).join('')}</select></div>` : ''}
    <div class="row"><button class="btn" ${act('closeAdd')}>Cancel</button><button class="btn p" id="asave" ${act('saveAdd')} ${exists ? 'disabled' : ''}>Save</button></div></div></div>`);
    $('#atr').focus();
    const [tr, inf] = await Promise.all([translate(word), info(word.toLowerCase())]);
    if (!$('#addm')) return;
    alts = tr.alts;
    if (tr.best && !$('#atr').value) $('#atr').value = tr.best;
    $('#astat').textContent = tr.best ? 'suggested by MyMemory — please check' : 'no suggestion — type it in';
    $('#alts').innerHTML = [tr.best, ...tr.alts].filter(Boolean).slice(0, 5).map((t, i) => `<button class="chip2" ${act('pickTr', i)}>${esc(t)}</button>`).join('');
    if (inf.def) $('#adef').textContent = (inf.pos ? inf.pos + ': ' : '') + inf.def;
    if (!$('#aex').value && inf.ex) $('#aex').value = inf.ex;
    alts = [tr.best, ...tr.alts].filter(Boolean);
  },
  pickTr: (el, i) => { if (alts[i]) $('#atr').value = alts[i]; },
  closeAdd: () => { const m = $('#addm'); if (m) m.remove(); },
  saveAdd: async () => {
    const w = $('#aw').value.trim(), t = $('#atr').value.trim();
    if (!w || !t) { toast('Please fill in the word and its translation'); return; }
    const les = $('#ales') ? S.cab.lessons.find(l => l.id === $('#ales').value) : null;
    const ok = await addWordRecord({ w, t, e: $('#aex').value, tag: $('#atag').value, lt: les ? les.title : '', ld: les ? les.date : today() });
    if (ok) selectActions.closeAdd();
  }
};
