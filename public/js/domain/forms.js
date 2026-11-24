// @ts-check
// Настраиваемые «схемы форм»: поля ученика, разделы отчёта по уроку, вопросы рефлексии.
// Схема это список описаний полей. Преподаватель правит схемы в «Настройках» без изменения кода.
import { str, safeUrl, isDate, int } from './validate.js';

export const FIELD_TYPES = {
  text: 'Короткий текст', longtext: 'Длинный текст', number: 'Число', select: 'Выбор из списка', multiselect: 'Несколько из списка',
  date: 'Дата', checkbox: 'Да / нет', url: 'Ссылка', tags: 'Теги', scale: 'Шкала 1–5'
};

/** Стартовые схемы. Меняются в кабинете: Настройки → Поля ученика / Отчёт по уроку / Рефлексия. */
export const DEFAULT_SCHEMAS = {
  fields: [
    { key: 'goal', label: 'Цель обучения', type: 'text', studentVisible: true },
    { key: 'level', label: 'Уровень', type: 'select', options: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'], studentVisible: true },
    { key: 'interests', label: 'Интересы', type: 'tags', studentVisible: false },
    { key: 'schedule', label: 'Удобное время занятий', type: 'text', studentVisible: false },
    { key: 'notes', label: 'Заметки преподавателя', type: 'longtext', studentVisible: false }
  ],
  report: [
    { key: 'covered', label: 'What we covered', type: 'longtext', hint: 'Темы и материал урока', studentVisible: true },
    { key: 'went_well', label: 'What went well', type: 'longtext', hint: 'Что получилось', studentVisible: true },
    { key: 'practise', label: 'What to practise', type: 'longtext', hint: 'Над чем поработать', studentVisible: true },
    { key: 'homework', label: 'Homework', type: 'longtext', hint: 'Домашнее задание', studentVisible: true },
    { key: 'next', label: 'Plan for the next lesson', type: 'longtext', hint: 'План на следующий урок', studentVisible: false },
    { key: 'private', label: 'Private notes', type: 'longtext', hint: 'Только для преподавателя', studentVisible: false }
  ],
  reflect: [
    { key: 'confidence', label: 'How confident do you feel with today’s material?', type: 'scale', studentVisible: true },
    { key: 'learned', label: 'What did you learn today?', type: 'longtext', studentVisible: true },
    { key: 'hard', label: 'What was difficult?', type: 'longtext', studentVisible: true },
    { key: 'question', label: 'A question for your teacher', type: 'text', studentVisible: true }
  ]
};
export const SCHEMA_NAMES = Object.keys(DEFAULT_SCHEMAS);
const KEY_RE = /^[a-z][a-z0-9_]{0,31}$/;

/** Проверяет и чистит схему, которую прислал клиент. Дубли ключей получают суффикс. */
export function cleanSchema(list, max = 40) {
  if (!Array.isArray(list)) return [];
  const seen = new Set(), out = [];
  for (const d of list.slice(0, max)) {
    if (!d || typeof d !== 'object') continue;
    const type = Object.prototype.hasOwnProperty.call(FIELD_TYPES, d.type) ? d.type : 'text';
    let key = String(d.key || '').toLowerCase();
    if (!KEY_RE.test(key)) key = 'f' + Math.random().toString(36).slice(2, 8);
    while (seen.has(key)) key = key.slice(0, 28) + Math.random().toString(36).slice(2, 5);
    seen.add(key);
    const o = { key, label: str(d.label, 100).trim() || key, type, studentVisible: !!d.studentVisible, archived: !!d.archived };
    if (d.hint) o.hint = str(d.hint, 160);
    if (type === 'select' || type === 'multiselect') o.options = (Array.isArray(d.options) ? d.options : []).map(x => str(x, 60).trim()).filter(Boolean).slice(0, 30);
    out.push(o);
  }
  return out;
}

/** Проверяет значения формы по схеме. Неизвестные ключи отбрасываются, значения приводятся к типу. */
export function cleanValues(schema, values) {
  const v = values && typeof values === 'object' ? values : {}, out = {};
  for (const d of schema) {
    if (!(d.key in v)) continue;
    const x = v[d.key];
    switch (d.type) {
      case 'text': out[d.key] = str(x, 200); break;
      case 'longtext': out[d.key] = str(x, 5000); break;
      case 'number': { const n = Number(x); out[d.key] = x === '' || x == null || !Number.isFinite(n) ? '' : n; break; }
      case 'select': out[d.key] = (d.options || []).includes(x) ? x : ''; break;
      case 'multiselect': out[d.key] = (Array.isArray(x) ? x : []).filter(y => (d.options || []).includes(y)); break;
      case 'date': out[d.key] = isDate(x) ? x : ''; break;
      case 'checkbox': out[d.key] = x === true; break;
      case 'url': out[d.key] = safeUrl(x); break;
      case 'tags': out[d.key] = (Array.isArray(x) ? x : String(x || '').split(',')).map(y => str(y, 40).trim()).filter(Boolean).slice(0, 20); break;
      case 'scale': out[d.key] = x === '' || x == null ? '' : int(x, 1, 5, ''); break;
    }
  }
  return out;
}

/** Только «видимые ученику» поля схемы. */
export const visibleSchema = schema => schema.filter(d => d.studentVisible && !d.archived);
/** Значения, оставленные только для видимых полей. */
export function visibleValues(schema, values) {
  const o = {};
  visibleSchema(schema).forEach(d => { if (values && d.key in values) o[d.key] = values[d.key]; });
  return o;
}
