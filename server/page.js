// Выдача HTML-упражнений из библиотеки. Файл загружается в изолированный iframe (sandbox без allow-same-origin)
// со своей политикой безопасности: нет доступа к cookie и данным платформы, сетевые запросы запрещены.
import { sha256 } from './crypto.js';

const BRIDGE = `<script>(function(){var P=window.parent;function send(m){m.wt=1;P.postMessage(m,'*')}
window.WT={report:function(r){r=r||{};send({type:'result',score:+r.score||0,max:+r.max||0,ms:+r.ms||0,detail:String(r.detail||'').slice(0,500)})},
ready:function(){send({type:'ready'})},
onPath:function(cb){window.addEventListener('message',function(e){var d=e.data;if(d&&d.wt===1&&d.type==='path')cb(d.topics||[])});send({type:'ready'})}};
try{window.localStorage.getItem('x')}catch(e){var m={},s={getItem:function(k){return k in m?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}}};
try{Object.defineProperty(window,'localStorage',{value:s});Object.defineProperty(window,'sessionStorage',{value:s})}catch(e2){}}
var t;document.addEventListener('selectionchange',function(){clearTimeout(t);t=setTimeout(function(){var s=window.getSelection(),x=s?String(s).trim():'';
if(!x||x.length>60||x.split(/\\s+/).length>3||!s.rangeCount){send({type:'select',text:''});return}
var r=s.getRangeAt(0).getBoundingClientRect(),c='';try{var el=s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement;c=(el.closest('p,li,td,label,h1,h2,h3,div')||el).textContent.trim().slice(0,300)}catch(e){}
send({type:'select',text:x,ctx:c,rect:{x:r.left,y:r.top,w:r.width,h:r.height}})},250)});})();</script>`;

export const PAGE_CSP = "sandbox allow-scripts allow-popups allow-forms; default-src 'none'; script-src 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net; style-src 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; img-src data: blob: https:; font-src data: https://fonts.gstatic.com https://cdnjs.cloudflare.com; media-src data: https:; connect-src 'none'; base-uri 'none'; form-action 'none'";

export function inject(html) {
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + BRIDGE);
  if (/<html[^>]*>/i.test(html)) return html.replace(/<html[^>]*>/i, m => m + '<head>' + BRIDGE + '</head>');
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' + BRIDGE + '</head><body>' + html + '</body></html>';
}

/** Одноразовый короткоживущий билет (создают операции t.pageTicket / s.pageTicket) открывает один файл из библиотеки. */
export async function servePage({ store, t }) {
  const none = { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, body: 'Not found' };
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(String(t || ''))) return none;
  const tix = await store.get('tix:' + sha256(t));
  const item = tix && (await store.get('lib:' + tix.libId));
  if (!item || item.kind !== 'html' || !item.html) return none;
  return {
    status: 200, body: inject(item.html),
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': PAGE_CSP, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'SAMEORIGIN' }
  };
}
