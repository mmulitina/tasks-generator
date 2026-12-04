// Три мини-практики: главная, список заданий практики, завершение. Само задание рисует taskview.js.
import { $, esc, pc } from '../core/util.js';
import { act, onChange } from '../core/ui.js';
import { S, save, syncSessions } from './state.js';
import { GROUPS, STAGES, DEFAULT_PLAN } from '../domain/constants.js';
import { TASKS, byId, isManual, previewFor } from '../domain/tasks.js';
import { makeQueue, weakSet } from '../domain/planner.js';
import { pst } from '../domain/stats.js';
import { recDate, today, dayDiff, fd, relLabel } from '../domain/schedule.js';
import { VIEWS } from './taskview.js';

/** Блок «Teacher feedback»: оценки и комментарии преподавателя к практике. */
function fbBlock(k) {
  const rv = S.D.review, st = S.A.p[k] && pst(S.D, S.A, k);
  if (!rv || !st) return '';
  const it = st.man.filter(m => m.r && (m.r.k || m.r.n)), mk = { ok: 'Great', half: 'Partly', bad: 'Needs work' };
  if (!it.length && !st.c && !(k === 2 && rv.g)) return '';
  return '<h3>Teacher feedback</h3>' + (st.c ? `<div class="fbk">${esc(st.c)}</div>` : '') +
    it.map(m => `<div><b>${esc(m.p)}</b><div class="wr">${esc(m.a)}</div><div class="fbk"><b>${mk[m.r.k] || ''}</b>${m.r.n ? ' · ' + esc(m.r.n) : ''}</div></div>`).join('') +
    (k === 2 && rv.g ? `<div class="fbk">${esc(rv.g)}</div>` : '');
}
const saved = () => '<div class="send"><b>Your results are saved</b><p>Your teacher can see them automatically. There is no need to send any file.</p></div>';

export function rPrac() { ({ home, list, task, done })[S.view](); }

function home() {
  const P = $('#p-prac'); P.classList.remove('tk');
  const nextK = STAGES.findIndex((s, k) => !(S.A.p[k] && S.A.p[k].fin)); // главная кнопка на экране одна: ближайшая невыполненная практика
  P.innerHTML = '<p class="intro">Three short practices spaced over a week help new words stay in your memory. Do each one on its recommended day.</p>' + STAGES.map((s, k) => {
    const p = S.A.p[k], rec = recDate(S.D, k), df = dayDiff(today(), rec), st = p && pst(S.D, S.A, k);
    const status = p && p.fin ? `Done · ${st.acc}%` : p ? `${st.done} of ${st.n} tasks` : 'Not started';
    return `<div class="sc ${p && p.fin ? 'd2' : ''}"><div class="sn">${k + 1}</div><div class="sb"><h3>${s.n}</h3><p>${s.d}</p><div class="sm">Recommended: ${fd(rec)} (${relLabel(df)})</div><div class="sm"><b>${status}</b></div>${st && st.c ? `<div class="fbk">Teacher: ${esc(st.c)}</div>` : ''}</div><button class="btn ${k === nextK ? 'p' : ''}" ${act('openP', k)}>${p && p.fin ? 'Open' : p ? 'Continue' : 'Start'}</button></div>`;
  }).join('') + (S.A.p.some(p => p && p.fin) ? saved() : '');
}

function openP(k) {
  const rec = recDate(S.D, k);
  if (!S.A.p[k] && dayDiff(today(), rec) > 0 && !confirm('This practice is recommended on ' + fd(rec) + '. Practising early works less well. Start anyway?')) return;
  if (!S.A.p[k]) {
    const q = makeQueue({ k, words: S.W, types: S.D.types, custom: S.D.custom, level: S.D.level, nw: S.D.nw, weak: weakSet(S.D, S.A, k, S.C.sessions) });
    S.A.p[k] = { q, log: [], man: {}, t: Date.now(), fin: null };
    save();
  }
  S.cur = k; S.queue = S.A.p[k].q; S.view = 'list'; rPrac();
}

function list() {
  const P = $('#p-prac'); P.classList.remove('tk');
  const q = S.queue, done = q.filter(x => x.st).length, left = q.findIndex(x => !x.st && !isManual(x.t)), p = S.A.p[S.cur];
  let h = `<div class="top"><button class="back" ${act('toHome')}>← All practices</button><span>Practice ${S.cur + 1} · ${STAGES[S.cur].n}</span></div><div class="ls-h"><b>${done} of ${q.length}</b><span class="mut">tasks done</span><div class="pb"><i style="width:${pc(done, q.length)}%"></i></div></div><div class="gg">`;
  GROUPS.forEach(g => {
    const rows = TASKS.filter(t => t.group === g.id).map(t => ({ t, idx: q.map((x, i) => (x.t === t.id ? i : -1)).filter(i => i >= 0) })).filter(r => r.idx.length);
    if (!rows.length) return;
    const all = rows.flatMap(r => r.idx), dn = all.filter(i => q[i].st).length;
    h += `<div class="gc${g.id === 'write' ? ' wide' : ''}"><div class="gh"><h3>${g.en}</h3><span>${dn} / ${all.length}</span></div><p class="gd">${g.enD}</p>` + rows.map(r => {
      const nx = r.idx.find(i => !q[i].st), man = r.t.manual;
      const btn = nx !== undefined ? `<button class="btn s" ${act('go', nx)}>${r.idx.some(i => q[i].st) ? 'Continue' : 'Start'}</button>` : man ? `<button class="btn s" ${act('go', r.idx[0])}>Edit</button>` : '<span class="dn">Done ✓</span>';
      return `<div class="gr"><div class="gt"><b>${r.t.en}</b>${btn}</div><div class="dots">${r.idx.map((i, k) => `<button class="dt ${q[i].st || ''}" title="${esc(previewFor(S.W, q[i]).slice(0, 50))}" ${q[i].st && !man ? 'disabled' : ''} ${act('go', i)}>${{ ok: '✓', bad: '✕', man: '✎' }[q[i].st] || k + 1}</button>`).join('')}</div></div>`;
    }).join('') + '</div>';
  });
  P.innerHTML = h + `</div><div class="row">${left >= 0 ? `<button class="btn p" ${act('go', left)}>${done ? 'Continue' : 'Start'}</button>` : `<button class="btn p" ${act('finish')}>${p.fin ? 'Show summary' : 'Finish practice'}</button>`}</div>`;
}

function task() {
  const P = $('#p-prac'); P.classList.add('tk');
  const q = S.queue[S.qi], def = byId[q.t];
  S.lock = false; S.t0 = Date.now();
  const same = S.queue.map((x, k) => [x, k]).filter(([x]) => x.t === q.t), pos = same.findIndex(([, k]) => k === S.qi) + 1;
  const gn = GROUPS.find(g => g.id === def.group).en;
  const H = `<div class="top"><button class="back" ${act('toList')}>← All tasks</button><span>${gn} · ${pos} of ${same.length}</span></div><div class="sg">${same.map(([x, k]) => `<i class="${x.st || ''}${k === S.qi ? ' cur' : ''}"></i>`).join('')}</div>`;
  VIEWS[q.t]({ P, q, w: S.W[q.i], W: S.W, LV: S.LV, H, next: nxt });
}

function done() {
  const P = $('#p-prac'); P.classList.remove('tk');
  const st = pst(S.D, S.A, S.cur), nx = S.cur < 2 ? recDate(S.D, S.cur + 1) : null;
  const weak = Object.entries(st.ws).filter(([, [o, n]]) => o < n).map(e => e[0]);
  P.innerHTML = `<div class="top"><button class="back" ${act('toHome')}>← All practices</button><span>Practice ${S.cur + 1} · ${STAGES[S.cur].n}</span></div><div class="ring" style="--p:${st.acc}"><span>${st.acc}%</span></div><p class="qt" style="margin-top:14px">${st.ok} of ${st.tot} answers correct</p>` +
    (weak.length ? `<h3>Words to review</h3><div class="wd r">${weak.map(w => `<span>${esc(w)}</span>`).join('')}</div><p class="mut">They will come back in your next practice.</p>` : '<p class="g" style="text-align:center;font-weight:700">No mistakes. Well done!</p>') +
    (nx ? `<p class="qt">Next practice: <b>${fd(nx)}</b></p>` : '<p class="qt">That was the last practice for this lesson.</p>') + saved() + fbBlock(S.cur);
}

function nxt() {
  const t = S.queue[S.qi].t;
  let n = S.queue.findIndex((q, i) => i > S.qi && q.t === t && !q.st);
  if (n < 0) n = S.queue.findIndex(q => q.t === t && !q.st);
  if (n < 0) S.view = 'list'; else S.qi = n;
  rPrac();
}

export const practiceActions = {
  openP: (el, k) => openP(k),
  go: (el, i) => { S.qi = i; S.view = 'task'; rPrac(); },
  nxt,
  toHome: () => { S.view = 'home'; rPrac(); },
  toList: () => { S.view = 'list'; rPrac(); },
  finish: () => {
    const p = S.A.p[S.cur];
    if (!p.fin) {
      const e = S.queue.filter(q => isManual(q.t) && !q.st).length;
      if (e && !confirm(e + ' writing task(s) are empty. Finish anyway?')) return;
      p.fin = Date.now(); save(); syncSessions();
    }
    S.view = 'done'; rPrac();
  }
};

export function rExtra() {
  const X = S.X;
  $('#p-extra').innerHTML = X.length ? X.map((x, i) => `<div class="lk"><input type="checkbox" ${S.A.ex.includes(i) ? 'checked' : ''} ${actTick(i)}><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.title || x.url)}</a></div>`).join('') + '<p class="mut">Tick each task when you finish it.</p>' : '<p class="mut">No extra tasks.</p>';
}
const actTick = i => onChange('tick', i);
export const extraActions = { tick: (el, i) => { const k = S.A.ex.indexOf(i); if (el.checked) { if (k < 0) S.A.ex.push(i); } else if (k >= 0) S.A.ex.splice(k, 1); save(); } };
