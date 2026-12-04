// Страница ученика: загрузка данных по секретной ссылке, вкладки, запуск.
import { $, ld, esc } from '../core/util.js';
import { rpc } from '../core/rpc.js';
import { bindEvents, register, act } from '../core/ui.js';
import { S, save, flush, localCopy, syncSessions } from './state.js';
import { rCards, cardActions, prefetch } from './cards.js';
import { rPrac, practiceActions, rExtra, extraActions } from './practice.js';
import { rAsgList, rLessons, rProg, saveRefl } from './cabinet.js';
import { rDict, dictActions } from './dictionary.js';
import { rPath, pathActions } from './path.js';
import { bindFrames } from './bridge.js';
import { initSelect, selectActions } from './select.js';
import { rAsk, askActions } from './ask.js';
import { rHtml, htmlActions } from './html.js';
import { LEVELS, DEFAULT_PLAN } from '../domain/constants.js';
import { summs } from '../domain/stats.js';
import { fd } from '../domain/schedule.js';

function hdr(t, chips, html) {
  $('#ttl').innerHTML = html || esc(t);
  $('#chips').innerHTML = chips.filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
  document.title = t;
}
function fail(m) {
  hdr('Practice', []); $('#tabs').innerHTML = '';
  document.querySelector('main').insertAdjacentHTML('beforeend', `<p class="intro" style="margin-top:20px">${esc(m)}</p>`);
}

function show(t) {
  S.tab = t;
  const L = S.mode === 'cab' ? [['list', 'Assignments'], ['lessons', 'Lessons'], ['dict', 'Dictionary'], ['path', 'My path'], ['ask', 'Questions'], ['prog', 'My progress']]
    : S.D.kind === 'html' ? [['html', 'Exercise']] : [['prac', 'Practice'], ['cards', 'Cards'], ['extra', 'Extra tasks']];
  $('#tabs').innerHTML = (S.mode === 'asg' ? `<a class="tl2" href="/s/${encodeURIComponent(S.tok)}">← All assignments</a>` : '') + L.map(([k, n]) => `<button class="${k === t ? 'on' : ''}" ${act('show', k)}>${n}</button>`).join('');
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('on', p.id === 'p-' + t));
  ({ list: rAsgList, lessons: rLessons, dict: rDict, path: rPath, ask: rAsk, prog: rProg, html: rHtml, prac: rPrac, cards: rCards, extra: rExtra })[t]();
}

async function boot() {
  const p = location.pathname.split('/').filter(Boolean);
  S.tok = p[1] || ''; S.aid = p[3] || '';
  try { S.cab = await rpc('s.cab', { tok: S.tok }); }
  catch (e) { fail(e.status === 404 || e.status === 400 ? 'This link is not valid. Please ask your teacher for a new one.' : 'Could not load your page. Check your internet connection and reload.'); return; }
  S.cab.asgs.forEach(a => { if (a.snap) summs(Object.assign({}, a.D, { review: a.review || null }), a.snap).forEach(s => { S.C.sessions[s.key] = s; }); });
  if (S.aid) {
    const a = S.cab.asgs.find(x => x.aid === S.aid);
    if (!a) { fail('This assignment was not found.'); return; }
    S.D = Object.assign({}, a.D, { review: a.review || null, sub: S.cab.sub || null });
    S.W = S.D.words; S.X = S.D.extras || []; S.LV = LEVELS[S.D.level] || LEVELS.mid;
    S.D.plan = S.D.plan || DEFAULT_PLAN; S.D.custom = S.D.custom || []; S.D.types = S.D.types || []; S.D.nw = S.D.nw || 5;
    const isHtml = S.D.kind === 'html';
    S.A = a.snap || (isHtml ? { results: [] } : { upd: 0, p: [null, null, null], known: [], ex: [] });
    const l = isHtml ? null : localCopy();
    if (l && (l.upd || 0) > (S.A.upd || 0)) { S.A = l; save(); } // копия в браузере новее серверной (был обрыв связи)
    S.mode = 'asg'; syncSessions();
    hdr(S.D.title || 'Word practice', [S.D.student || S.cab.name, fd(S.D.date), (LEVELS[S.D.level] || LEVELS.mid).en + ' level', isHtml ? 'Exercise' : S.W.length + ' words']);
    S.view = 'home';
    if (isHtml) show('html'); else { show('prac'); prefetch(); }
  } else {
    S.mode = 'cab';
    hdr('Hello, ' + S.cab.name + '!', [S.cab.sub ? 'Lessons left: ' + S.cab.sub.left : ''], 'Hello, <span class="gtx">' + esc(S.cab.name) + '</span>!');
    show('list');
  }
}

register({ show: (el, t) => show(t), saveRefl, ...practiceActions, ...extraActions, ...cardActions, ...dictActions, ...askActions, ...htmlActions, ...pathActions, ...selectActions });
bindEvents();
bindFrames();
initSelect();
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && S.A) flush(true); });
addEventListener('pagehide', () => { if (S.A) flush(true); });
boot();
