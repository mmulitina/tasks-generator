// Личный словарь ученика: карточки с озвучкой, переводом, примером, тегом темы и урока.
// Источники слов: лексические домашние задания, преподаватель, сам ученик (в том числе выделением слова на странице).
import { $, esc, toast } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { act, onInput } from '../core/ui.js';
import { speak, info } from '../core/audio.js';
import { mergeDict, dKey } from '../domain/dictionary.js';
import { today, fd } from '../domain/schedule.js';
import { S } from './state.js';

const st = { q: '', tag: '', form: null, study: false }; // form: null | 'new' | id слова

const find = id => S.cab.dict.find(e => e.id === id);
export const findByWord = w => S.cab.dict.find(e => dKey(e.w) === dKey(w));

function cardHtml(e) {
  return `<article class="dcard" id="c_${esc(e.id)}"><div class="dtop"><b class="dword">${esc(e.w)}</b><button class="snd s" aria-label="Play ${esc(e.w)}" ${act('sayWord', e.id)}>▶</button></div><div class="ipa2" id="ipa_${esc(e.id)}"></div>
    <div class="dmean" ${act('reveal', e.id)}><div class="dtr">${esc(e.t)}</div>${e.e ? `<div class="dex">“${esc(e.e)}”</div>` : ''}</div>
    <div class="dtags">${e.tag ? `<span class="chip2">${esc(e.tag)}</span>` : ''}${e.lt || e.ld ? `<span class="chip2">${esc(e.lt || (e.src === 'student' ? 'Added' : 'Lesson'))}${e.ld ? ' · ' + fd(e.ld).slice(0, 5) : ''}</span>` : ''}${e.src === 'student' ? `<span class="chip2 ok">mine</span><button class="back" ${act('editWord', e.id)}>edit</button><button class="back" ${act('delWord', e.id)}>delete</button>` : ''}</div></article>`;
}
function filtered() {
  const q = st.q.toLowerCase();
  return S.cab.dict.filter(e => (!st.tag || e.tag === st.tag) && (!q || (e.w + ' ' + e.t + ' ' + (e.e || '')).toLowerCase().includes(q)));
}
function listHtml() {
  const list = filtered();
  return list.length ? `<div class="dgrid ${st.study ? 'study' : ''}">${list.map(cardHtml).join('')}</div>` : '<p class="intro">No words yet. Words from your homework appear here automatically. You can also select any English word on the page and add it.</p>';
}
/** Транскрипция подгружается лениво, чтобы не нагружать словарь запросами. */
async function hydrate() {
  for (const e of filtered().slice(0, 18)) {
    const r = await info(e.w); const el = $('#ipa_' + e.id);
    if (el) el.textContent = r.ipa || '';
  }
}

function formHtml() {
  const e = st.form === 'new' ? {} : find(st.form) || {};
  const tags = [...new Set(S.cab.dict.map(x => x.tag).filter(Boolean))];
  const les = S.cab.lessons.slice().sort((a, b) => b.date.localeCompare(a.date));
  return `<div class="lc dform"><h3>${st.form === 'new' ? 'Add a word' : 'Edit word'}</h3>
  <div class="fld"><label class="f" for="dw">Word</label><input type="text" id="dw" value="${esc(e.w || '')}" maxlength="80"></div>
  <div class="fld"><label class="f" for="dtr">Translation</label><input type="text" id="dtr" value="${esc(e.t || '')}" maxlength="120"></div>
  <div class="fld"><label class="f" for="dex">Example</label><input type="text" id="dex" value="${esc(e.e || '')}" maxlength="300"></div>
  <div class="fld"><label class="f" for="dtag">Topic tag</label><input type="text" id="dtag" list="dtags" value="${esc(e.tag || '')}" maxlength="40"><datalist id="dtags">${tags.map(t => `<option value="${esc(t)}">`).join('')}</datalist></div>
  ${les.length ? `<div class="fld"><label class="f" for="dles">Lesson</label><select id="dles"><option value="">—</option>${les.map(l => `<option value="${esc(l.id)}" ${e.lt === l.title && e.ld === l.date ? 'selected' : ''}>${fd(l.date)} · ${esc(l.title || 'Lesson')}</option>`).join('')}</select></div>` : ''}
  <div class="row"><button class="btn" ${act('cancelWord')}>Cancel</button><button class="btn p" ${act('saveWord')}>Save</button></div></div>`;
}

export function rDict() {
  const tags = [...new Set(S.cab.dict.map(e => e.tag).filter(Boolean))].sort();
  $('#p-dict').innerHTML = `<div class="dbar"><input type="search" id="dq" placeholder="Search words…" value="${esc(st.q)}" ${onInput('dictQ')} aria-label="Search"><button class="btn ${st.study ? 'on' : ''}" ${act('studyMode')}>Study mode</button><button class="btn p" ${act('addWord')}>+ Add word</button></div>
  <div class="tagrow"><button class="chip2 ${st.tag ? '' : 'ok'}" ${act('dictTag', '')}>All (${S.cab.dict.length})</button>${tags.map(t => `<button class="chip2 ${st.tag === t ? 'ok' : ''}" ${act('dictTag', t)}>${esc(t)}</button>`).join('')}</div>
  ${st.study ? '<p class="sm">Study mode: translations are hidden. Tap a card to reveal it.</p>' : ''}
  <div id="dform">${st.form ? formHtml() : ''}</div><div id="dlist">${listHtml()}</div>`;
  hydrate();
}

async function persist(own) {
  const r = await rpc('s.dictSave', { tok: S.tok, entries: own });
  S.cab.dict = mergeDict(S.cab.dict.filter(e => e.src === 'teacher'), S.cab.dict.filter(e => e.src === 'hw'), r.entries);
  return r.entries;
}

/** Добавление слова из любого места сайта (выделение слова, форма словаря). */
export async function addWordRecord(rec) {
  if (findByWord(rec.w)) { toast('This word is already in your dictionary'); return false; }
  try { await persist([...S.cab.dict.filter(e => e.src === 'student'), rec]); toast('Added to your dictionary'); if (S.tab === 'dict') rDict(); return true; }
  catch (e) { toast('Could not save. Please try again.'); return false; }
}

export const dictActions = {
  dictQ: el => { st.q = el.value; $('#dlist').innerHTML = listHtml(); hydrate(); },
  dictTag: (el, t) => { st.tag = t; rDict(); },
  studyMode: () => { st.study = !st.study; rDict(); },
  reveal: (el, id) => { if (st.study) { const c = $('#c_' + id); if (c) c.classList.toggle('show'); } },
  sayWord: (el, id) => { const e = find(id); if (e) speak(e.w); },
  addWord: () => { st.form = 'new'; rDict(); $('#dw').focus(); },
  editWord: (el, id) => { st.form = id; rDict(); },
  cancelWord: () => { st.form = null; rDict(); },
  saveWord: async () => {
    const w = $('#dw').value.trim(), t = $('#dtr').value.trim();
    if (!w || !t) { toast('Please fill in the word and its translation'); return; }
    const les = $('#dles') ? S.cab.lessons.find(l => l.id === $('#dles').value) : null;
    const rec = { w, t, e: $('#dex').value, tag: $('#dtag').value, lt: les ? les.title : '', ld: les ? les.date : today() };
    if (st.form === 'new') { if (await addWordRecord(rec)) { st.form = null; rDict(); } return; }
    try { await persist(S.cab.dict.filter(e => e.src === 'student').map(e => (e.id === st.form ? Object.assign({}, e, rec) : e))); toast('Saved'); st.form = null; rDict(); }
    catch (e) { toast('Could not save. Please try again.'); }
  },
  delWord: async (el, id) => {
    if (!confirm('Delete this word?')) return;
    try { await persist(S.cab.dict.filter(e => e.src === 'student' && e.id !== id)); rDict(); } catch (e) { toast('Could not delete'); }
  }
};
