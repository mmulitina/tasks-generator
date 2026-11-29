// Личный словарь ученика: слова из домашних заданий, слова от преподавателя и свои. Озвучка по кнопке.
import { $, esc, toast } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { act, onInput, onChange } from '../core/ui.js';
import { speak } from '../core/audio.js';
import { mergeDict } from '../domain/dictionary.js';
import { today, fd } from '../domain/schedule.js';
import { S } from './state.js';

const st = { q: '', tag: '', form: null }; // form: null | 'new' | id слова

const find = id => S.cab.dict.find(e => e.id === id);

function listHtml() {
  const q = st.q.toLowerCase();
  const list = S.cab.dict.filter(e => (!st.tag || e.tag === st.tag) && (!q || (e.w + ' ' + e.t + ' ' + (e.e || '')).toLowerCase().includes(q)));
  if (!list.length) return '<p class="intro">No words yet. Words from your homework appear here automatically, and you can add your own.</p>';
  return list.map(e => `<div class="dw"><div class="dh"><b>${esc(e.w)}</b><button class="snd s" aria-label="Play ${esc(e.w)}" ${act('sayWord', e.id)}>▶</button><span class="dt2">${esc(e.t)}</span></div>
    ${e.e ? `<div class="de">${esc(e.e)}</div>` : ''}
    <div class="dtags">${e.tag ? `<span class="chip2">${esc(e.tag)}</span>` : ''}${e.lt || e.ld ? `<span class="chip2">${esc(e.lt || (e.src === 'student' ? 'Added' : 'Lesson'))}${e.ld ? ' · ' + fd(e.ld).slice(0, 5) : ''}</span>` : ''}${e.src === 'student' ? `<span class="chip2 ok">mine</span><button class="back" ${act('editWord', e.id)}>edit</button><button class="back" ${act('delWord', e.id)}>delete</button>` : ''}</div></div>`).join('');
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
  $('#p-dict').innerHTML = `<div class="dbar"><input type="search" id="dq" placeholder="Search words…" value="${esc(st.q)}" ${onInput('dictQ')} aria-label="Search"><button class="btn p" ${act('addWord')}>+ Add word</button></div>
  <div class="tagrow"><button class="chip2 ${st.tag ? '' : 'ok'}" ${act('dictTag', '')}>All (${S.cab.dict.length})</button>${tags.map(t => `<button class="chip2 ${st.tag === t ? 'ok' : ''}" ${act('dictTag', t)}>${esc(t)}</button>`).join('')}</div>
  <div id="dform">${st.form ? formHtml() : ''}</div><div id="dlist">${listHtml()}</div>`;
}

async function persist(own) {
  const r = await rpc('s.dictSave', { tok: S.tok, entries: own });
  S.cab.dict = mergeDict(S.cab.dict.filter(e => e.src === 'teacher'), S.cab.dict.filter(e => e.src === 'hw'), r.entries);
  return r.entries;
}

export const dictActions = {
  dictQ: el => { st.q = el.value; $('#dlist').innerHTML = listHtml(); },
  dictTag: (el, t) => { st.tag = t; rDict(); },
  sayWord: (el, id) => { const e = find(id); if (e) speak(e.w); },
  addWord: () => { st.form = 'new'; rDict(); $('#dw').focus(); },
  editWord: (el, id) => { st.form = id; rDict(); },
  cancelWord: () => { st.form = null; rDict(); },
  saveWord: async () => {
    const w = $('#dw').value.trim(), t = $('#dtr').value.trim();
    if (!w || !t) { toast('Please fill in the word and its translation'); return; }
    const les = $('#dles') ? S.cab.lessons.find(l => l.id === $('#dles').value) : null;
    const rec = { w, t, e: $('#dex').value, tag: $('#dtag').value, lt: les ? les.title : '', ld: les ? les.date : today() };
    const own = S.cab.dict.filter(e => e.src === 'student');
    const next = st.form === 'new' ? [...own, rec] : own.map(e => (e.id === st.form ? Object.assign({}, e, rec) : e));
    try {
      const before = S.cab.dict.length;
      await persist(next);
      if (st.form === 'new' && S.cab.dict.length === before) toast('This word is already in your dictionary');
      else toast('Saved');
      st.form = null; rDict();
    } catch (e) { toast('Could not save. Please try again.'); }
  },
  delWord: async (el, id) => {
    if (!confirm('Delete this word?')) return;
    try { await persist(S.cab.dict.filter(e => e.src === 'student' && e.id !== id)); rDict(); } catch (e) { toast('Could not delete'); }
  }
};
