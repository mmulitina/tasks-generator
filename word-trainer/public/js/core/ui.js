// @ts-check
// Обработчики событий без inline-JS: в HTML пишем data-act="имя(аргументы)", а функции регистрируем через register().
// Это позволяет включить строгую политику безопасности (CSP) без 'unsafe-inline' для скриптов.
import { esc } from './util.js';

/** @type {Record<string, (el:any, ...args:any[])=>any>} */
const ACT = {};
export const register = o => Object.assign(ACT, o);

/** Строка-атрибут для HTML: ${act('open', 'abc', 3)} → data-act="open('abc',3)" */
const attr = (name, fn, args) => `${name}="${esc(fn + '(' + JSON.stringify(args).slice(1, -1).replace(/"/g, "'") + ')')}"`;
export const act = (fn, ...a) => attr('data-act', fn, a);
export const onInput = (fn, ...a) => attr('data-input', fn, a);
export const onChange = (fn, ...a) => attr('data-change', fn, a);
export const onEnter = (fn, ...a) => attr('data-enter', fn, a);

function run(code, el) {
  const m = /^([A-Za-z_$][\w$]*)\(([\s\S]*)\)$/.exec(String(code).trim());
  if (!m || !ACT[m[1]]) return;
  let args = [];
  if (m[2].trim()) { try { args = JSON.parse('[' + m[2].replace(/'/g, '"') + ']'); } catch (e) { return; } }
  return ACT[m[1]](el, ...args);
}

export function bindEvents() {
  const find = (ev, a) => ev.target && ev.target.closest ? ev.target.closest('[' + a + ']') : null;
  document.addEventListener('click', ev => { const el = find(ev, 'data-act'); if (el) run(el.getAttribute('data-act'), el); });
  document.addEventListener('input', ev => { const el = find(ev, 'data-input'); if (el) run(el.getAttribute('data-input'), el); });
  document.addEventListener('change', ev => { const el = find(ev, 'data-change'); if (el) run(el.getAttribute('data-change'), el); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter') { const el = find(ev, 'data-enter'); if (el) run(el.getAttribute('data-enter'), el); } });
}
