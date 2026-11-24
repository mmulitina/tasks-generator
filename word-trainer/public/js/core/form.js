// @ts-check
// Формы по схеме: один и тот же код рисует поля ученика, разделы отчёта и вопросы рефлексии.
import { esc, $ } from './util.js';
import { FIELD_TYPES } from '../domain/forms.js';

const sel = (v, o) => (v === o ? ' selected' : '');

/** HTML одного поля. Значение читается обратно функцией readForm по атрибуту data-fk. */
export function fieldHtml(d, val, opts = {}) {
  const k = esc(d.key), hint = esc(d.hint || ''), id = (opts.pre || '') + 'f_' + k;
  let c = '';
  switch (d.type) {
    case 'longtext': c = `<textarea id="${id}" data-fk="${k}" placeholder="${hint}">${esc(val)}</textarea>`; break;
    case 'number': c = `<input type="number" id="${id}" data-fk="${k}" value="${esc(val)}">`; break;
    case 'date': c = `<input type="date" id="${id}" data-fk="${k}" value="${esc(val)}">`; break;
    case 'url': c = `<input type="text" id="${id}" data-fk="${k}" value="${esc(val)}" placeholder="https://…">`; break;
    case 'tags': c = `<input type="text" id="${id}" data-fk="${k}" value="${esc(Array.isArray(val) ? val.join(', ') : val)}" placeholder="через запятую">`; break;
    case 'checkbox': c = `<label class="inl"><input type="checkbox" id="${id}" data-fk="${k}" ${val ? 'checked' : ''}> ${esc(opts.checkLabel || 'Да')}</label>`; break;
    case 'select': c = `<select id="${id}" data-fk="${k}"><option value="">—</option>${(d.options || []).map(o => `<option${sel(val, o)}>${esc(o)}</option>`).join('')}</select>`; break;
    case 'multiselect': c = `<div class="chk" id="${id}" data-fk="${k}" data-multi>${(d.options || []).map(o => `<label class="inl"><input type="checkbox" value="${esc(o)}" ${(val || []).includes(o) ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`; break;
    case 'scale': c = `<div class="scale" id="${id}" data-fk="${k}" data-scale>${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="${id}" value="${n}" ${Number(val) === n ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>`; break;
    default: c = `<input type="text" id="${id}" data-fk="${k}" value="${esc(val)}" placeholder="${hint}">`;
  }
  const flag = opts.showVisibility ? `<small class="vis">${d.studentVisible ? 'видно ученику' : 'только вам'}</small>` : '';
  return `<div class="fld"><label class="f" for="${id}">${esc(d.label)} ${flag}</label>${c}</div>`;
}

export const formHtml = (schema, values = {}, opts = {}) => schema.filter(d => !d.archived).map(d => fieldHtml(d, values[d.key], opts)).join('');

/** Читает значения формы внутри root по схеме. */
export function readForm(root, schema) {
  const out = {};
  for (const d of schema) {
    if (d.archived) continue;
    const el = root.querySelector(`[data-fk="${d.key}"]`);
    if (!el) continue;
    if (d.type === 'checkbox') out[d.key] = el.checked;
    else if (d.type === 'multiselect') out[d.key] = [...el.querySelectorAll('input:checked')].map(x => x.value);
    else if (d.type === 'scale') { const r = el.querySelector('input:checked'); out[d.key] = r ? Number(r.value) : ''; }
    else if (d.type === 'tags') out[d.key] = el.value.split(',').map(x => x.trim()).filter(Boolean);
    else out[d.key] = el.value;
  }
  return out;
}

/** Значение для показа текстом (в карточках и отчётах). */
export function showValue(d, v) {
  if (v == null || v === '' || (Array.isArray(v) && !v.length)) return '';
  if (d.type === 'checkbox') return v ? 'Да' : 'Нет';
  if (Array.isArray(v)) return v.join(', ');
  if (d.type === 'scale') return v + ' / 5';
  return String(v);
}

export { FIELD_TYPES, $ };
