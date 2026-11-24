// @ts-check
// Мелкие проверки входных данных. Используются и сервером (обязательно), и браузером (для подсказок).
export const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Строка не длиннее n символов, без управляющих символов. */
export const str = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, n);
export const isId = v => typeof v === 'string' && ID_RE.test(v);
export const isDate = v => typeof v === 'string' && DATE_RE.test(v) && !Number.isNaN(Date.parse(v));
/** Только http(s)-ссылки: javascript: и прочее отбрасывается. */
export function safeUrl(v) {
  const s = str(v, 400).trim();
  if (!s) return '';
  const u = /^https?:\/\//i.test(s) ? s : 'https://' + s;
  try { const x = new URL(u); return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : ''; } catch (e) { return ''; }
}
export const int = (v, min, max, dflt) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt; };
export class ValidationError extends Error { constructor(m) { super(m); this.status = 400; this.expose = true; } }
