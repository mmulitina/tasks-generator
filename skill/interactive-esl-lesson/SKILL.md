---
name: interactive-esl-lesson
description: Build an interactive HTML English-grammar lesson (Learn / Practise / Speak tabs) for a given level (A2-C1) and grammar topic. The file works on its own and also uploads to the school platform Library, where it can be assigned to students and its score feeds their statistics (WT.report). Use when the user (an English teacher or learner) asks for an interactive lesson, урок, интерактивное задание, упражнения с проверкой, speaking tasks, or a lesson "in the same format" on any grammar point (tenses, conditionals, clefts, modals, passive, etc.). Output is ONE self-contained .html file. By default it is delivered as a downloadable file for the platform Library; publish with the Artifact tool only when the user wants a quick shareable link.
---

# Interactive ESL lesson (single-page HTML)

## 1. Workflow

1. Take the **topic** and **level** from the request. If either is missing, ask one short question; otherwise assume and state the assumption in one line.
2. Plan briefly: grammar points, 6-10 quiz items, 6-9 typed items, 6 "which is correct" items, 5 unscramble items, 4-8 speaking tasks.
3. Write one file with `create_file` to `/mnt/user-data/outputs/<topic>-<level>.html`.
4. **Deliver.** Default (platform lesson): call `present_files` with the file so the teacher can upload it in the platform **Library → + HTML-упражнение**. The platform reads the `<title>` and the `wt:` meta tags (section 2a), so title, topic and tags fill in by themselves. Only if the user asks for a link or a preview, publish with the Artifact tool (`action: "publish"`, `file_path`, a one-emoji `favicon`, `title`).
5. To change a lesson: edit the file (`str_replace`) and present it again. For a lesson that was published, use the Artifact `action: "edit"` with `url` and `edits` (old_str/new_str pairs copied exactly from the file). Rewrite the whole file only for big changes.
6. Reply briefly: what is on each tab, how many graded items the lesson has (the platform score is out of that number) and how to upload it. Offer extras (answer key, more exercises, school branding).

Keep the first build lean (about 20 KB of HTML). Expand through edits when the user asks for more.

## 2. Page structure

- `<h1>` topic, one-line level subtitle.
- Sticky `<nav>` with three tabs: **Learn**, **Practise**, **Speak** (plain JS show/hide, no router).
- **Learn:** short intro with one neutral vs. target sentence; one `.card` per form (tag, pattern, 2-4 examples with the target in `<b>`); a "Which one do I choose?" table when forms compete; 3-4 "Watch out" notes (`.warn`); button to jump to Practise.
- **Practise:** (1) multiple choice with `___` gap, (2) typed completion/rewrite, (3) "Which sentence is correct?", (4) unscramble. Sticky score pill at the bottom, then the platform bar (`#sendbar`, section 2a).
- **Speak:** one card per task: title, 1-2 line instruction, 2-4 useful phrases, random prompt button, optional 60 s timer, "I did this task" checkbox (`class="speak-done"`).

## 2a. Platform integration (school site)

The same file works standalone and inside the school platform. The platform loads it in a sandboxed iframe and adds an object `window.WT`. Standalone, `window.WT` does not exist, so every platform call is guarded with `if (window.WT)`.

**Metadata in `<head>`** (the Library upload form reads these):

```html
<title>Present perfect vs past simple (B1)</title>
<meta name="wt:topic" content="Present perfect">
<meta name="wt:level" content="B1">
<meta name="wt:tags" content="grammar, tenses">
```

**Scoring contract.** Graded items are the multiple-choice, typed, "which is correct" and unscramble items. Speaking tasks are **not** graded. Define `N` as the number of graded items, computed from the data arrays. The platform score is `score = pts`, `max = N` (unanswered items count as zero, so a half-finished lesson never looks perfect).

**When to report.** Automatically once, when every graded item has been answered (`total >= N`), and also when the student presses **Send my result** (shown only when `window.WT` exists). Report again only if the numbers changed. Put the speaking progress into `detail` (for example `Speaking tasks done: 2 / 4`).

```js
// ---- school platform bridge: does nothing when the file is opened on its own ----
let N=0,sentKey='';const t0=Date.now();
function sendResult(){ if(!window.WT) return false; const key=pts+'/'+N; if(key===sentKey) return false;
 WT.report({score:pts,max:N,ms:Date.now()-t0,detail:'Speaking tasks done: '+document.querySelectorAll('.speak-done:checked').length+' / '+document.querySelectorAll('.speak-done').length});
 sentKey=key; return true }
function platform(){ if(!window.WT) return; $('#sendbar').hidden=false;
 if(total>=N&&sendResult()) $('#sendmsg').textContent='Result sent to your teacher ✓ ('+pts+' / '+N+')';
 $('#sendbtn').disabled=(pts+'/'+N)===sentKey }
// call platform() at the end of upd(); set N once after the data arrays exist: N=MC.length+T.length+W.length+U.length;
$('#sendbtn').onclick=()=>{ if(sendResult()) $('#sendmsg').textContent='Result sent: '+pts+' / '+N; platform() };
```

Markup (inside the Practise tab, below the score pill): `<div id="sendbar" hidden><button class="btn" id="sendbtn">Send my result</button> <span id="sendmsg"></span></div>`. Each speaking checkbox gets `class="speak-done"`.

**Hard limits inside the platform iframe** (a page that ignores them still opens but misbehaves):
- No `alert`, `confirm`, `prompt` (modals are blocked). No `fetch`/XHR/WebSocket (network is blocked).
- `localStorage`/`sessionStorage` are replaced by temporary memory: do not rely on saved progress.
- External scripts only from `cdnjs.cloudflare.com` or `cdn.jsdelivr.net`; fonts from Google Fonts. Prefer none.
- File size under 380 KB (the lean 20 KB build is far below).
- The platform adds an "Add to dictionary" popup when a student selects an English word in the lesson: keep real English words as plain text (do not put each word in a separate button) so selection works.

## 3. Content rules by level

- **A2-B1:** CEFR-friendly vocabulary, short examples, one grammar idea per card, the Learn tab can use a comparison table. Typed items ask for a short verb phrase, not a whole sentence.
- **B2-C1:** longer examples, nuance (register, emphasis, common errors), rewrite items that need a whole sentence, speaking tasks that require 3+ target structures.
- Every MC item has exactly one defensible answer. Vary the position of the correct option. Each item has a one-line explanation.
- Typed items: lower-case accepted list that covers contractions and natural variants. If the answer is not matched, show the model answer plus "(another answer may also work.)".
- Speaking tasks use real communication goals (correct a false statement, arrange a meeting, pitch an idea, role-play a complaint), include a prompt pool of 4-6 items, and a self-check.
- Use typographic apostrophes and quotes (’ “ ”) in visible text. Keep straight quotes in HTML, CSS and JS syntax.

## 4. Hosting rules (published artifact; the school platform follows the same limits)

The hosting environment enforces these; a page that ignores them publishes but breaks.

- One self-contained .html file, under 16 MB. CSS and JS inline.
- External scripts only from `cdnjs.cloudflare.com`, `cdn.jsdelivr.net/npm/`, `cdn.tailwindcss.com`, `code.jquery.com`, pinned to an exact version. This lesson needs none; prefer vanilla JS.
- External stylesheets only from `fonts.googleapis.com` (font files from `fonts.gstatic.com`). Always give a fallback stack: `Fraunces, Georgia, serif` and `"DM Sans", system-ui, sans-serif`.
- No remote images, no `fetch` to other sites, no `window.storage`, no Claude API calls. Keep score and state in memory (JS variables). `localStorage` may be used only for per-viewer extras and must be wrapped in try/catch.
- Plain download links do nothing. Do not offer "download" buttons.
- Mobile: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, safe-area padding on `:root`, sticky nav at `top: env(safe-area-inset-top, 0px)`, wide tables in an `overflow-x:auto` wrapper.
- Light and dark themes: colours as tokens on `:root`, redefined under `@media (prefers-color-scheme: dark)` guarded with `:root:not([data-theme="light"])`, and again under `:root[data-theme="dark"]`. Give `body` an explicit background.
- Respect `prefers-reduced-motion`. Visible `:focus-visible` outlines. Buttons are real `<button>` elements.
- Tab state does not need to sync with the URL hash. If hash routing is added, use plain `#name` only.

## 5. Base CSS (template)

```css
:root{--bg:#fbf7fa;--surface:#fff;--ink:#2a1630;--muted:#6d5a73;--line:#e6d9ea;--accent:#7a2a73;--accent-ink:#fff;--soft:#f3e4f1;--ok:#1f7a4d;--okbg:#e2f4ea;--bad:#b3302f;--badbg:#fbe5e4;--focus:#c2188a;
box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#1a1020;--surface:#25172d;--ink:#f4e9f6;--muted:#b9a5bf;--line:#43304c;--accent:#e08fd6;--accent-ink:#2a1630;--soft:#3a2443;--ok:#6fd6a0;--okbg:#17382a;--bad:#ff8f8c;--badbg:#42201f;--focus:#ff7ad1}}
:root[data-theme="dark"]{/* same dark values */}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 "DM Sans",system-ui,sans-serif}
main{max-width:760px;margin:0 auto;padding:28px 18px 64px}
h1,h2,h3{font-family:Fraunces,Georgia,serif;line-height:1.2}
nav{display:flex;position:sticky;top:env(safe-area-inset-top,0px);background:var(--bg);border-bottom:1px solid var(--line);z-index:5}
nav button{flex:1;font:inherit;background:none;border:0;border-bottom:3px solid transparent;padding:12px 4px;color:var(--muted)}
nav button[aria-selected="true"]{color:var(--accent);border-color:var(--accent)}
.card{background:var(--surface);border:1px solid var(--line);border-radius:12px;padding:16px 18px;margin:12px 0}
.tag{background:var(--soft);color:var(--accent);border-radius:99px;padding:2px 10px;font-weight:700;font-size:.82rem}
.opt,.btn,.tile{font:inherit;border:1.5px solid var(--line);background:var(--surface);color:var(--ink);border-radius:8px;padding:8px 16px}
.btn{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.opt.ok,.good{background:var(--okbg);border-color:var(--ok);color:var(--ok)}
.opt.bad,.wrong{background:var(--badbg);border-color:var(--bad);color:var(--bad)}
.score{position:sticky;bottom:calc(8px + env(safe-area-inset-bottom,0px));background:var(--ink);color:var(--bg);border-radius:99px;padding:8px 18px;text-align:center}
.warn{border-left:4px solid var(--accent);padding:4px 14px;color:var(--muted)}
.line{min-height:48px;display:flex;flex-wrap:wrap;gap:6px;padding:8px;border:1.5px dashed var(--line);border-radius:8px}
.prompt{font-family:Fraunces,Georgia,serif;font-size:1.2rem;min-height:2.6em;white-space:pre-line}
```

Rebrand by changing only the colour tokens (keep dark-mode values readable) and the fonts.

## 6. JS building blocks

Shared state and helpers:

```js
const $=s=>document.querySelector(s);
let pts=0,total=0;
const upd=()=>{$('#score').textContent='Score: '+pts+' / '+total;platform()}; // platform() is defined in section 2a
const norm=s=>s.toLowerCase().replace(/[’'‘]/g,'').replace(/[.!?,]/g,'').replace(/\s+/g,' ').trim();
```

Tabs:

```js
const tabs=[...document.querySelectorAll('nav button')];
function show(t){tabs.forEach(b=>b.setAttribute('aria-selected',b.dataset.t===t));
 ['learn','practice','speak'].forEach(id=>$('#'+id).hidden=id!==t);window.scrollTo(0,0)}
tabs.forEach(b=>b.onclick=()=>show(b.dataset.t));
```

Multiple choice (data: `[question with ___, [options], correctIndex, explanation]`; for "which is correct" use `[sentenceA, sentenceB, correctIndex, explanation]` with `numbered=false`, `col=true`):

```js
function mc(list,el,col,numbered){list.forEach((q,i)=>{const d=document.createElement('div');d.className='card';
 d.innerHTML=(numbered?'<div>'+(i+1)+'. '+q[0].replace('___','<b>_____</b>')+'</div>':'')+'<div class="opts'+(col?' col':'')+'"></div><p class="fb"></p>';
 const opts=numbered?q[1]:q.slice(0,2);
 opts.forEach((o,j)=>{const b=document.createElement('button');b.className='opt';b.textContent=o;
  b.onclick=()=>{d.querySelectorAll('.opt').forEach(x=>x.disabled=true);total++;
   if(j===q[2]){b.classList.add('ok');pts++;d.querySelector('.fb').textContent='Correct. '+q[3]}
   else{b.classList.add('bad');d.querySelectorAll('.opt')[q[2]].classList.add('ok');d.querySelector('.fb').textContent='Not quite. '+q[3]}upd()};
  d.querySelector('.opts').appendChild(b)});el.appendChild(d)})}
```

Typed items (data: `[prompt with ___, modelAnswer, [acceptedNormalisedAnswers]]`). Accepted answers must already be in `norm()` form (lower case, no apostrophes): `"i'll go"` becomes `"ill go"`.

```js
T.forEach((t,i)=>{const d=document.createElement('div');d.className='card';
 d.innerHTML='<div>'+(i+1)+'. '+t[0].replace('___','<b>_____</b>')+'</div><input type="text" aria-label="Your answer" autocomplete="off"><div class="row"><button class="btn">Check</button></div><p class="fb"></p>';
 const inp=d.querySelector('input'),fb=d.querySelector('.fb'),btn=d.querySelector('.btn');let done=false;
 const go=()=>{if(done||!inp.value.trim())return;done=true;total++;
  if(t[2].includes(norm(inp.value))){pts++;inp.classList.add('good');fb.textContent='Correct!'}
  else{inp.classList.add('wrong');fb.textContent='Model answer: '+t[1]+' (another answer may also work.)'}
  btn.disabled=true;inp.readOnly=true;upd()};
 btn.onclick=go;inp.onkeydown=e=>{if(e.key==='Enter')go()};$('#tr').appendChild(d)});
```

Unscramble (data: array of correct sentences; compare the joined tiles with the sentence):

```js
sentences.forEach(s=>{const w=s.split(' '),d=document.createElement('div');d.className='card';
 d.innerHTML='<div class="line pool"></div><div class="line ans"></div><div class="row"><button class="btn">Check</button><button class="btn ghost">Reset</button></div><p class="fb"></p>';
 const pool=d.querySelector('.pool'),ans=d.querySelector('.ans'),fb=d.querySelector('.fb'),[ck,rs]=d.querySelectorAll('.btn');let done=false;
 const tiles=w.map((x,i)=>i).sort(()=>Math.random()-.5).map(i=>{const b=document.createElement('button');b.className='tile';b.textContent=w[i];
  b.onclick=()=>{if(!done)(b.parentNode===pool?ans:pool).appendChild(b)};return b});
 const reset=()=>{tiles.forEach(t=>pool.appendChild(t));fb.textContent=''};reset();rs.onclick=()=>{if(!done)reset()};
 ck.onclick=()=>{if(done)return;const got=[...ans.children].map(t=>t.textContent).join(' ');if(!got)return;done=true;total++;
  if(got===s){pts++;fb.textContent='Correct!'}else fb.textContent='Model answer: '+s;ck.disabled=true;upd()};
 $('#un').appendChild(d)});
```

Speaking prompts and timer (`S[n]` is an array of prompt strings, buttons carry `data-n`, prompt elements are `#p<n>`):

```js
document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{const n=b.dataset.n,a=S[n];$('#p'+n).textContent=a[Math.floor(Math.random()*a.length)]});
let iv=null;
$('#tb').onclick=()=>{clearInterval(iv);let s=60;$('#tm').textContent='1:00';
 iv=setInterval(()=>{s--;$('#tm').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(s<=0){clearInterval(iv);$('#tm').textContent='Time!'}},1000)};
```

Pairs prompts (e.g. two diaries) can be one string with `\n`; `.prompt` uses `white-space:pre-line`.

## 7. Speaking task ideas (adapt to the grammar)

Correct me (false statements) · one-minute talk with a random topic and timer · role-play (complaint, interview, shop) · story chain · advice column · myth or fact · diary swap and find a time to meet · describe a scene and predict · pitch an idea · dream trip. Each task names the target structures, gives 2-4 useful phrases and asks for at least three uses of the target form.

## 8. Final checklist

- [ ] One file, no external resources except allowed fonts, valid on mobile (viewport-fit=cover, safe-area).
- [ ] Light and dark tokens defined, body background set.
- [ ] No `window.storage`, no network calls, state in memory.
- [ ] Every MC and "which is correct" item has one unambiguous answer and an explanation.
- [ ] Typed accepted lists are in normalised form and include natural variants.
- [ ] Speaking tasks have phrases, a prompt pool, and a checkbox.
- [ ] Delivered with `present_files` (platform Library). Published as an artifact only if a link was requested; later changes then use `action: "edit"`.
- [ ] `<title>` and `wt:topic` / `wt:level` / `wt:tags` meta tags present.
- [ ] `N` equals the number of graded items; `WT.report` is guarded with `if (window.WT)`; `#sendbar` is hidden by default.
- [ ] No `alert` / `confirm` / `prompt`, no fetch, no dependence on `localStorage`.
