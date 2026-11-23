const $=s=>document.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const pc=(a,b)=>b?Math.round(a/b*100):0;
const fmt=ms=>{const s=Math.round(ms/1000);return s<60?s+' с':Math.floor(s/60)+' мин '+(s%60)+' с'};
const fd=d=>d?d.split('-').reverse().join('.'):'';
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const addDays=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.toISOString().slice(0,10)};
const dayDiff=(a,b)=>Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);
const ld=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const sv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
function dlBlob(text,name,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:(type||'text/html')+';charset=utf-8'}));a.download=name;a.click()}
const T={ch:'Choose the translation',rc:'Choose the word',ty:'Type the word',sc:'Build the word',so:'Build the sentence',ga:'Fill the gap',mp:'Match the pairs',ms:'Your own sentence',df:'Explain the word',st:'Mini story',dl:'Dialogue',cu:'Creative task'};
const TR={ch:'Выбрать перевод',rc:'Выбрать слово',ty:'Написать слово',sc:'Собрать слово из букв',so:'Собрать предложение',ga:'Вставить пропущенное слово',mp:'Соединить пары',ms:'Своё предложение',df:'Объяснить слово',st:'Мини-история',dl:'Диалог',cu:'Творческое задание'};
const MAN=['ms','df','st','dl','cu'];
const GR=[['Vocabulary','Recognise and match words',['ch','rc','mp']],['Spelling','Write words correctly',['ty','sc']],['Sentences','Build and complete sentences',['so','ga']],['Creative writing','Checked by your teacher',['ms','df','st','dl','cu']]];
const LE={easy:'Easy',mid:'Medium',hard:'Hard'},LN={easy:'Лёгкий',mid:'Средний',hard:'Сложный'};
const LVS={easy:{o:3,mp:4,st:3,hint:1,decoy:0,noTr:0},mid:{o:4,mp:5,st:4,hint:0,decoy:0,noTr:0},hard:{o:6,mp:6,st:5,hint:0,decoy:2,noTr:1}};
/* Три мини-практики по принципу интервальных повторений */
const ST=[
 {n:'Recognise',nr:'Узнавание',d:'Meet the words again',types:['ch','mp','rc']},
 {n:'Recall',nr:'Вспоминание',d:'Bring the words back from memory',types:['ty','sc','ga','rc','df']},
 {n:'Use',nr:'Использование',d:'Use the words in sentences and in writing',types:['ga','so','ty','ms','st','dl','cu']}];
const toks=w=>w.e?w.e.split(/\s+/):[];
const gapRe=w=>new RegExp('(^|[^A-Za-z])'+w.w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![A-Za-z])','i');
const prm=(W,q)=>q.t==='ms'?`Write your own sentence with the word “${W[q.i].w}” (${W[q.i].t})`:q.t==='df'?`Explain the word “${W[q.i].w}” in your own words in English, or come up with an association`:q.t==='st'?`Write a short story (4–6 sentences) using these words: ${q.g.map(i=>W[i].w).join(', ')}`:q.t==='dl'?`Write a dialogue (at least 4 lines) using these words: ${q.g.map(i=>W[i].w).join(', ')}`:q.p;
/* Статистика одной практики с учётом проверки преподавателя */
function pst(D,A,k){const p=A.p[k];if(!p)return null;const rv=D.review||{},ov=rv.a||{},mk=rv.m||{};
 const log=p.log.map(l=>Object.assign({},l,{o0:l.ok,ok:l.ok||!!ov[k+':'+l.qx]}));
 const tot=log.length,ok=log.filter(l=>l.ok).length,ms=log.reduce((s,l)=>s+l.ms,0),ws={},ty={};
 log.forEach(l=>{const w=D.words[l.i].w,a=ws[w]=ws[w]||[0,0],b=ty[l.t]=ty[l.t]||[0,0];a[0]+=l.ok?1:0;a[1]++;b[0]+=l.ok?1:0;b[1]++});
 const man=p.q.map((q,x)=>MAN.includes(q.t)?{t:q.t,x,p:prm(D.words,q),a:(p.man||{})[x]||'',r:mk[k+':'+x]||null}:null).filter(Boolean);
 const rs=man.filter(m=>m.r),score=rs.length?Math.round(rs.reduce((s,m)=>s+({ok:1,half:.5,bad:0}[m.r.k]||0),0)/rs.length*100):null;
 return{k,log,tot,ok,acc:pc(ok,tot),ms,ws,ty,man,score,fin:p.fin,start:p.t,n:p.q.length,done:p.q.filter(q=>q.st).length,c:(rv.c||{})[k]||''}}
function summs(D,A){const r=[];[0,1,2].forEach(k=>{const s=pst(D,A,k);if(s&&s.fin)r.push({key:D.aid+':'+k,aid:D.aid,k,title:D.title,date:D.date,fin:s.fin,acc:s.acc,ok:s.ok,tot:s.tot,ms:s.ms,ws:s.ws,ty:s.ty,score:s.score,c:s.c})});return r}
function trend(items){if(!items.length)return '<p class="mut">No data yet.</p>';
 const n=items.length,w=Math.max(260,n*44);
 return `<svg viewBox="0 0 ${w} 130" width="100%" style="max-width:${w}px" role="img">`+items.map((x,i)=>{const h=Math.round(x.v*.9),X=i*44+9;return `<rect x="${X}" y="${100-h}" width="26" height="${h}" rx="5" fill="${x.v<60?'var(--bad)':'var(--ac)'}"/><text x="${X+13}" y="${94-h}" text-anchor="middle" font-size="11" fill="currentColor">${x.v}</text><text x="${X+13}" y="118" text-anchor="middle" font-size="10" fill="var(--mut)">${x.l}</text>`}).join('')+'</svg>'}

async function rpc(op,data,keep){const r=await fetch('/api/rpc',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({op},data||{})),credentials:'same-origin',keepalive:!!keep});let j={};try{j=await r.json()}catch(e){}if(!r.ok)throw Object.assign(new Error(j.error||'error'),{status:r.status});return j}
