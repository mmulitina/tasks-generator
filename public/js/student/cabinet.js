// Личный кабинет ученика: список заданий, отчёты по урокам с мини-рефлексией, прогресс.
import { $, esc, pc, toast } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { act } from '../core/ui.js';
import { formHtml, readForm, showValue } from '../core/form.js';
import { trend } from '../core/charts.js';
import { S } from './state.js';
import { STAGES, DEFAULT_PLAN, ROLES } from '../domain/constants.js';
import { pst, pc as pcs } from '../domain/stats.js';
import { addDays, today, dayDiff, fd } from '../domain/schedule.js';

/** Короткая сводка по заданию: практики для слов, попытки для HTML-упражнений. */
export function asgSummary(a) {
  const Dx = Object.assign({}, a.D, { review: a.review || null });
  const role = a.D.role ? `<span class="chip2 role">${ROLES[a.D.role].en}</span>` : '';
  if (a.D.kind === 'html') {
    const rs = (a.snap && a.snap.results) || [], pcs = rs.filter(r => r.max > 0).map(r => pc(r.score, r.max));
    if (a.review && a.review.h) pcs.push(pc(a.review.h.score, a.review.h.max));
    return role + (rs.length || pcs.length ? `<span class="chip2 ok">${rs.length} attempt${rs.length === 1 ? '' : 's'}${pcs.length ? ' · best ' + Math.max(...pcs) + '%' : ''}</span>` : '<span class="chip2">not started</span>');
  }
  const pl = a.D.plan || DEFAULT_PLAN;
  return role + [0, 1, 2].map(k => {
    const s = a.snap && pst(Dx, a.snap, k), rec = addDays(a.D.date || today(), pl[k]);
    return `<span class="chip2 ${s && s.fin ? 'ok' : ''}">${k + 1} ${STAGES[k].n}: ${s && s.fin ? s.acc + '%' : s ? s.done + '/' + s.n : 'on ' + fd(rec).slice(0, 5)}</span>`;
  }).join('');
}

export function rAsgList() {
  const as = S.cab.asgs.slice().sort((a, b) => (b.D.date || '').localeCompare(a.D.date || ''));
  $('#p-list').innerHTML = as.length ? as.map(a => `<div class="sc"><div class="sb"><h3>${esc(a.D.title || 'Assignment')}</h3><p>${a.D.kind === 'html' ? 'Interactive exercise' : 'Lesson: ' + fd(a.D.date) + ' · ' + a.D.words.length + ' words'}</p><div class="sm" style="margin-top:8px">${asgSummary(a)}</div></div><a class="btn p" href="/s/${encodeURIComponent(S.tok)}/a/${encodeURIComponent(a.aid)}">Open</a></div>`).join('') : '<p class="intro">No assignments yet. Your teacher will add one after your next lesson.</p>';
}

/** Классная и домашняя работа урока: ссылки на назначенные задания. */
function work(l) {
  return ['class', 'home'].map(role => {
    const L = S.cab.asgs.filter(a => a.D.lid === l.id && a.D.role === role);
    return L.length ? `<div class="rs"><b>${ROLES[role].en}</b>${L.map(a => `<div class="lk"><a href="/s/${encodeURIComponent(S.tok)}/a/${encodeURIComponent(a.aid)}">${esc(a.D.title || 'Assignment')}</a><span>${asgSummary(a)}</span></div>`).join('')}</div>` : '';
  }).join('');
}

export function rLessons() {
  const { lessons, reportSchema, reflectSchema } = S.cab;
  const ls = lessons.slice().sort((a, b) => b.date.localeCompare(a.date));
  $('#p-lessons').innerHTML = ls.length ? ls.map(l => {
    const sections = reportSchema.map(d => { const v = showValue(d, l.report[d.key]); return v ? `<div class="rs"><b>${esc(d.label)}</b><div class="wr">${esc(v)}</div></div>` : ''; }).join('');
    return `<div class="lc"><h3>${esc(l.title || 'Lesson')}</h3><div class="sm">${fd(l.date)}</div>${sections || '<p class="mut">No notes for this lesson yet.</p>'}${work(l)}
      <h4>My reflection</h4><div class="rf" id="rf_${esc(l.id)}">${formHtml(reflectSchema, l.reflection || {}, { pre: l.id + '_' })}<button class="btn p" ${act('saveRefl', l.id)}>${l.reflection ? 'Update reflection' : 'Send reflection'}</button></div></div>`;
  }).join('') : '<p class="intro">Your teacher’s notes for each lesson will appear here. After a lesson you can also write a short reflection.</p>';
}

export async function saveRefl(el, lid) {
  const root = el.closest('.rf');
  try {
    const r = await rpc('s.reflect', { tok: S.tok, lid, answers: readForm(root, S.cab.reflectSchema) });
    const l = S.cab.lessons.find(x => x.id === lid);
    if (l) l.reflection = r.answers;
    el.textContent = 'Update reflection'; toast('Reflection saved. Thank you!');
  } catch (e) { toast('Could not save. Please try again.'); }
}

export function streak(ss) {
  const off = new Date().getTimezoneOffset() * 6e4, days = [...new Set(ss.map(s => new Date(s.fin - off).toISOString().slice(0, 10)))].sort();
  if (!days.length || dayDiff(days[days.length - 1], today()) > 1) return 0;
  let n = 1;
  for (let i = days.length - 1; i > 0; i--) { if (dayDiff(days[i - 1], days[i]) === 1) n++; else break; }
  return n;
}

export function rProg() {
  const ss = Object.values(S.C.sessions).sort((a, b) => a.fin - b.fin), wa = {}, { profile, sub, asgs } = S.cab;
  const ok = ss.reduce((a, s) => a + s.ok, 0), tot = ss.reduce((a, s) => a + s.tot, 0), ms = ss.reduce((a, s) => a + s.ms, 0);
  ss.forEach(s => Object.entries(s.ws || {}).forEach(([w, [o, n]]) => { const a = (wa[w] = wa[w] || [0, 0]); a[0] += o; a[1] += n; }));
  const strong = Object.entries(wa).filter(([, [o, n]]) => n >= 2 && o / n >= 0.8).map(e => e[0]);
  const weak = Object.entries(wa).filter(([, [o, n]]) => o / n < 0.6).map(e => e[0]);
  const chips = l => l.length ? l.map(w => `<span>${esc(w)}</span>`).join('') : '<span style="background:none;padding:0;color:var(--mut)">none yet</span>';
  const about = profile.schema.map(d => { const v = showValue(d, profile.values[d.key]); return v ? `<div class="sm"><b>${esc(d.label)}:</b> ${esc(v)}</div>` : ''; }).join('');
  $('#p-prog').innerHTML = (about ? `<div class="fbk"><b>About my learning</b>${about}</div>` : '') +
    asgs.filter(a => a.review && a.review.g).map(a => `<div class="fbk"><b>${esc(a.D.title || 'Teacher')}:</b> ${esc(a.review.g)}</div>`).join('') +
    `<div class="kp"><div><b>${ss.length}</b><span>practices finished</span></div><div><b>${tot ? pc(ok, tot) + '%' : '—'}</b><span>overall accuracy</span></div><div><b>${tot}</b><span>answers given</span></div><div><b>${Math.round(ms / 6e4)} min</b><span>time practising</span></div><div><b>${streak(ss)}</b><span>day streak</span></div><div><b>${Object.keys(wa).length}</b><span>words practised</span></div>${sub ? `<div><b>${sub.left}</b><span>lessons left in your pack</span></div>` : ''}</div>
    <h3>Accuracy by practice</h3>${trend(ss.slice(-12).map(s => ({ v: s.acc, l: fd(s.date).slice(0, 5) + '·' + (s.k < 3 ? s.k + 1 : 'ex') })))}
    <h3>Strong words</h3><div class="wd g">${chips(strong)}</div><h3>Words to review</h3><div class="wd r">${chips(weak)}</div>
    <h3>History</h3>${ss.length ? ss.slice().reverse().map(s => `<div class="tl"><b>${esc(s.title || 'Practice')} · ${STAGES[s.k] ? STAGES[s.k].n : 'Exercise'}</b><span>${new Date(s.fin).toLocaleDateString('en-GB')} · ${s.acc}% correct${s.score != null ? ' · writing ' + s.score + '%' : ''}</span>${s.c ? `<div class="fbk">${esc(s.c)}</div>` : ''}</div>`).join('') : '<p class="mut">Finish your first practice to see your history here.</p>'}`;
}
