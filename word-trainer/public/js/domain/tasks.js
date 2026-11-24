// @ts-check
// Реестр типов заданий (метаданные). Рисуют задания модули public/js/student/taskview.js.
// Чтобы добавить новый тип: 1) запись здесь, 2) функция отрисовки в taskview.js с тем же id. См. EXTENDING.md.
//
// kind определяет, как планировщик (planner.js) включает задание в практику:
//   'word'      одно задание на слово (по кругу из доступных типов)
//   'pairs'     одно задание на группу слов (например, «соединить пары»)
//   'wordText'  письменное задание на слово (не более max штук)
//   'wordsText' одно письменное задание на несколько слов
//   'custom'    свободные задания, которые вводит преподаватель

/** @param {{e?:string,w:string}} w */
export const tokens = w => (w.e ? w.e.split(/\s+/) : []);
export const hasSentence = w => tokens(w).length >= 3;
/** Регулярное выражение, которое находит слово в примере (для «вставить пропущенное слово»). */
export const gapRegex = w => new RegExp('(^|[^A-Za-z])' + w.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z])', 'i');
export const hasGap = w => !!(w.e && gapRegex(w).test(w.e));

const list = (W, q) => q.g.map(i => W[i].w).join(', ');

export const TASKS = [
  { id: 'ch', group: 'vocab', kind: 'word', manual: false, en: 'Choose the translation', ru: 'Выбрать перевод', hint: 'слово → варианты ответа', preview: (q, W) => W[q.i].w },
  { id: 'rc', group: 'vocab', kind: 'word', manual: false, en: 'Choose the word', ru: 'Выбрать слово по переводу', hint: 'перевод → варианты ответа', preview: (q, W) => W[q.i].t },
  { id: 'mp', group: 'vocab', kind: 'pairs', manual: false, en: 'Match the pairs', ru: 'Соединить пары', hint: 'слово ↔ перевод', preview: (q, W) => list(W, q) },
  { id: 'ty', group: 'spell', kind: 'word', manual: false, en: 'Type the word', ru: 'Написать слово по переводу', hint: 'ввод с клавиатуры', preview: (q, W) => W[q.i].t },
  { id: 'sc', group: 'spell', kind: 'word', manual: false, en: 'Build the word', ru: 'Собрать слово из букв', hint: 'анаграмма', eligible: w => /^[A-Za-z]{3,}$/.test(w.w), preview: (q, W) => W[q.i].t },
  { id: 'so', group: 'sent', kind: 'word', manual: false, en: 'Build the sentence', ru: 'Собрать предложение', hint: 'нужен пример после «|»', eligible: hasSentence, preview: (q, W) => W[q.i].w },
  { id: 'ga', group: 'sent', kind: 'word', manual: false, en: 'Fill the gap', ru: 'Вставить пропущенное слово', hint: 'нужен пример после «|»', eligible: hasGap, preview: (q, W) => W[q.i].t },
  { id: 'ms', group: 'write', kind: 'wordText', manual: true, max: 5, en: 'Your own sentence', ru: 'Своё предложение со словом', hint: 'свободный ответ',
    prompt: (W, q) => `Write your own sentence with the word “${W[q.i].w}” (${W[q.i].t})`, preview: (q, W) => W[q.i].w },
  { id: 'df', group: 'write', kind: 'wordText', manual: true, max: 3, en: 'Explain the word', ru: 'Объяснить слово своими словами', hint: 'определение или ассоциация',
    prompt: (W, q) => `Explain the word “${W[q.i].w}” in your own words in English, or come up with an association`, preview: (q, W) => W[q.i].w },
  { id: 'st', group: 'write', kind: 'wordsText', manual: true, en: 'Mini story', ru: 'Мини-история из слов', hint: '3–5 слов по уровню',
    prompt: (W, q) => `Write a short story (4–6 sentences) using these words: ${list(W, q)}`, preview: (q, W) => list(W, q) },
  { id: 'dl', group: 'write', kind: 'wordsText', manual: true, en: 'Dialogue', ru: 'Диалог из слов', hint: '3–5 слов по уровню',
    prompt: (W, q) => `Write a dialogue (at least 4 lines) using these words: ${list(W, q)}`, preview: (q, W) => list(W, q) },
  { id: 'cu', group: 'write', kind: 'custom', manual: true, en: 'Creative task', ru: 'Свои творческие задания', hint: 'по одному в строке', hidden: true,
    prompt: (W, q) => q.p, preview: (q, W) => q.p }
];

export const byId = Object.fromEntries(TASKS.map(t => [t.id, t]));
export const TASK_IDS = TASKS.map(t => t.id);
export const isManual = id => !!(byId[id] && byId[id].manual);
/** Текст письменного задания. */
export const promptFor = (W, q) => (byId[q.t] && byId[q.t].prompt ? byId[q.t].prompt(W, q) : '');
export const previewFor = (W, q) => (byId[q.t] ? byId[q.t].preview(q, W) : '');
