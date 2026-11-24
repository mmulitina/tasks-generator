// @ts-check
// Мелкие помощники для браузера. Все вставки пользовательского текста в HTML проходят через esc().
export const $ = (s, r = document) => /** @type {any} */ (r.querySelector(s));
export const $$ = (s, r = document) => /** @type {any[]} */ ([...r.querySelectorAll(s)]);
export const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pc = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const fmt = ms => { const s = Math.round(ms / 1000); return s < 60 ? s + ' с' : Math.floor(s / 60) + ' мин ' + (s % 60) + ' с'; };
/** Локальное хранилище браузера: только для черновиков и копии прогресса на случай обрыва связи. */
export const ld = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
export const sv = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* хранилище недоступно */ } };
export function download(text, name, type = 'text/html') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  a.download = name; a.click();
}
export const uid = () => 'a' + crypto.randomUUID().replace(/-/g, '');
export function toast(m) {
  const e = document.createElement('div');
  e.className = 'toast'; e.textContent = m; document.body.appendChild(e);
  setTimeout(() => e.remove(), 2400);
}
