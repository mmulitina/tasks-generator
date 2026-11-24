// Отрисовка заданий. Каждому типу из domain/tasks.js соответствует функция в реестре VIEWS (внизу файла).
// Чтобы добавить новый тип задания: допишите функцию сюда и запись в domain/tasks.js (см. EXTENDING.md).
import { $, esc, shuf } from '../core/util.js';
import { act } from '../core/ui.js';
import { S, save, recordAnswer } from './state.js';
import { gapRegex, tokens, promptFor } from '../domain/tasks.js';

const norm = s => s.toLowerCase().replace(/[.!?,;:]+$/, '').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  const d = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
  return d[b.length];
}
const NEXT = `<button class="btn p" id="nx" style="display:none" ${act('nxt')}>Next</button>`;
const FB = `<div class="fb" id="fb"></div><div class="row">${NEXT}</div>`;

/** Подсказка первой буквы каждого слова (лёгкий уровень). */
const hint = (c, w) => (c.LV.hint ? `<div class="hint">${esc(w.w.replace(/\S+/g, t => t[0] + '_'.repeat(t.length - 1)).split('').join(' '))}</div>` : '');

/** Выбор из вариантов. */
function choice(c, prompt, sub, right, pool) {
  const others = shuf([...new Set(pool.filter(x => x !== right))]).slice(0, c.LV.o - 1), opts = shuf([right, ...others]);
  c.P.innerHTML = c.H + `<div class="q">${esc(prompt)}</div><div class="qt">${sub}</div>` + opts.map((o, k) => `<button class="opt" data-o="${k}">${esc(o)}</button>`).join('') + FB;
  c.P.querySelectorAll('.opt').forEach((b, k) => b.onclick = () => {
    if (S.lock) return;
    const ok = opts[k] === right;
    b.classList.add(ok ? 'ok' : 'bad');
    if (!ok) c.P.querySelectorAll('.opt').forEach((x, j) => { if (opts[j] === right) x.classList.add('ok'); });
    recordAnswer(c.q, ok, opts[k], right);
  });
}

/** Ввод с клавиатуры. */
function typed(c, right, head, sub) {
  c.P.innerHTML = c.H + head + `<div class="qt">${sub}</div>` + hint(c, c.w) +
    `<input class="ans" id="an" autocomplete="off" autocapitalize="off" spellcheck="false"><div class="fb" id="fb"></div><div class="row"><button class="btn p" id="ck">Check</button>${NEXT}</div>`;
  const inp = $('#an'), ck = $('#ck');
  inp.focus();
  const chk = () => {
    if (S.lock) return;
    const v = inp.value, a = norm(v), b = norm(right), ok = a === b;
    inp.disabled = true; ck.style.display = 'none';
    recordAnswer(c.q, ok, v, right, !ok && b.length > 3 && lev(a, b) <= 2);
  };
  ck.onclick = chk;
  inp.onkeydown = e => { if (e.key === 'Enter') chk(); };
}

/** Сборка слова или предложения из плиток. */
function assemble(c, toks, sep, target, sub, head) {
  let bank = shuf(toks.map((x, k) => ({ x, k }))), out = [];
  c.P.innerHTML = c.H + head + `<div class="qt">${sub}</div><div class="tiles" id="ob"></div><div class="tiles" id="bk" style="border-style:solid"></div>` +
    `<div class="fb" id="fb"></div><div class="row"><button class="btn" id="rs">Reset</button><button class="btn p" id="ck">Check</button>${NEXT}</div>`;
  const draw = () => {
    $('#ob').innerHTML = out.map((b, j) => `<button class="tile" data-o="${j}">${esc(b.x)}</button>`).join('');
    $('#bk').innerHTML = bank.map((b, j) => `<button class="tile" data-b="${j}">${esc(b.x)}</button>`).join('');
    if (S.lock) return;
    c.P.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { bank.push(out.splice(+b.dataset.o, 1)[0]); draw(); });
    c.P.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { out.push(bank.splice(+b.dataset.b, 1)[0]); draw(); });
  };
  $('#rs').onclick = () => { if (S.lock) return; bank = bank.concat(out); out = []; draw(); };
  $('#ck').onclick = () => {
    if (S.lock || !out.length) return;
    const v = out.map(b => b.x).join(sep);
    $('#ck').style.display = 'none'; $('#rs').style.display = 'none';
    recordAnswer(c.q, norm(v) === norm(target), v, target);
  };
  draw();
}

/** Соединить пары: слово слева, перевод справа. */
function pairs(c) {
  let sel = null, msg = '';
  const m = new Set(), bad = new Set(), ids = c.q.g, right = shuf(ids);
  const draw = () => {
    c.P.innerHTML = c.H + '<div class="qt" style="margin:12px 0">Match each word with its translation: tap a word on the left, then its translation on the right</div><div class="mp"><div>' +
      ids.map(i => `<button class="opt ${m.has(i) ? 'ok' : sel === i ? 'sel' : ''}" data-l="${i}" ${m.has(i) ? 'disabled' : ''}>${esc(c.W[i].w)}</button>`).join('') + '</div><div>' +
      right.map(i => `<button class="opt ${m.has(i) ? 'ok' : ''}" data-r="${i}" ${m.has(i) ? 'disabled' : ''}>${esc(c.W[i].t)}</button>`).join('') + '</div></div>' + FB;
    $('#fb').textContent = msg;
    if (m.size === ids.length) { $('#fb').innerHTML = '<span class="g">All pairs matched!</span>'; $('#nx').style.display = ''; $('#nx').focus(); return; }
    c.P.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { sel = +b.dataset.l; msg = ''; draw(); });
    c.P.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
      if (sel === null) { msg = 'Pick a word on the left first'; draw(); return; }
      const r = +b.dataset.r;
      if (r === sel) {
        m.add(r); msg = '';
        if (m.size === ids.length) {
          S.queue[S.qi].st = bad.size ? 'bad' : 'ok';
          ids.forEach(i => S.A.p[S.cur].log.push({ qx: S.qi, i, t: c.q.t, ok: !bad.has(i), given: '', ms: (Date.now() - S.t0) / ids.length }));
          save();
        }
      } else { bad.add(sel); msg = 'Not a match, try again'; }
      sel = null; draw();
    });
  };
  draw();
}

/** Письменное задание: ответ сохраняется, проверяет преподаватель. */
function write(c) {
  const cur = (S.A.p[S.cur].man || {})[S.qi] || '';
  c.P.innerHTML = c.H + `<div class="q sm">${esc(promptFor(c.W, c.q))}</div><textarea class="ans" id="mt" placeholder="Write your answer here…">${esc(cur)}</textarea>` +
    `<div class="row"><button class="btn p" id="mn">Save and continue</button></div><p class="qt" style="margin-top:12px">Your teacher will check this task. Your answer is saved automatically.</p>`;
  const keep = () => { S.A.p[S.cur].man[S.qi] = $('#mt').value; c.q.st = $('#mt').value.trim() ? 'man' : ''; save(); };
  $('#mt').oninput = keep;
  $('#mn').onclick = () => { keep(); c.next(); };
  $('#mt').focus();
}

/** Реестр отрисовщиков: ключ = id типа из domain/tasks.js. */
export const VIEWS = {
  ch: c => choice(c, c.w.w, 'Choose the correct translation', c.w.t, c.W.map(x => x.t)),
  rc: c => choice(c, c.w.t, 'Choose the English word', c.w.w, c.W.map(x => x.w)),
  ty: c => typed(c, c.w.w, `<div class="q">${esc(c.w.t)}</div>`, 'Type the word in English'),
  ga: c => typed(c, c.w.w, `<div class="q sm">${esc(c.w.e.replace(gapRegex(c.w), (m, a) => a + '_____'))}</div>`, c.LV.noTr ? 'Type the missing word' : 'Type the missing word. Hint: ' + esc(c.w.t)),
  sc: c => {
    let l = c.w.w.split('');
    for (let k = 0; k < 5 && l.join('') === c.w.w; k++) l = shuf(l);
    const extra = shuf('abcdefghijklmnopqrstuvwxyz'.split('').filter(x => !c.w.w.toLowerCase().includes(x))).slice(0, c.LV.decoy);
    assemble(c, l.concat(extra), '', c.w.w, c.LV.decoy ? 'Put the letters in the right order. Some letters are extra' : 'Put the letters in the right order', `<div class="q sm">${esc(c.w.t)}</div>`);
  },
  so: c => assemble(c, tokens(c.w), ' ', c.w.e, 'Put the words in the right order', `<div class="q sm">Target word: ${esc(c.w.w)} (${esc(c.w.t)})</div>`),
  mp: pairs,
  ms: write, df: write, st: write, dl: write, cu: write
};
