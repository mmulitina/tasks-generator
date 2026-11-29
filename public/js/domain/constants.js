// @ts-check
// Общие константы предметной области. Меняйте здесь названия групп, уровни сложности и этапы повторений.

/** Группы заданий (в одной группе задания показываются вместе). */
export const GROUPS = [
  { id: 'vocab', en: 'Vocabulary', enD: 'Recognise and match words', ru: 'Лексика', ruD: 'Узнавать и сопоставлять слова' },
  { id: 'spell', en: 'Spelling', enD: 'Write words correctly', ru: 'Написание', ruD: 'Правильно писать слова' },
  { id: 'sent', en: 'Sentences', enD: 'Build and complete sentences', ru: 'Предложения', ruD: 'Собирать и достраивать предложения' },
  { id: 'write', en: 'Creative writing', enD: 'Checked by your teacher', ru: 'Творческие задания', ruD: 'Проверяю я, ответы попадут в отчёт' }
];

/** Уровни сложности: o = вариантов ответа, mp = слов в «парах», st = слов в творческих, hint = подсказка, decoy = лишние буквы, noTr = без перевода в пропусках. */
export const LEVELS = {
  easy: { ru: 'Лёгкий', en: 'Easy', o: 3, mp: 4, st: 3, hint: 1, decoy: 0, noTr: 0, desc: '3 варианта ответа, подсказка первой буквы, пары по 4, творческие задания из 3 слов.' },
  mid: { ru: 'Средний', en: 'Medium', o: 4, mp: 5, st: 4, hint: 0, decoy: 0, noTr: 0, desc: '4 варианта ответа, без подсказок, пары по 5, творческие задания из 4 слов.' },
  hard: { ru: 'Сложный', en: 'Hard', o: 6, mp: 6, st: 5, hint: 0, decoy: 2, noTr: 1, desc: '6 вариантов ответа, без подсказок и без перевода в пропусках, лишние буквы в анаграммах, пары по 6, творческие из 5 слов.' }
};

/** Три мини-практики интервального повторения: какие типы заданий берёт каждая. */
export const STAGES = [
  { n: 'Recognise', nr: 'Узнавание', d: 'Meet the words again', types: ['ch', 'mp', 'rc'] },
  { n: 'Recall', nr: 'Вспоминание', d: 'Bring the words back from memory', types: ['ty', 'sc', 'ga', 'rc', 'df'] },
  { n: 'Use', nr: 'Использование', d: 'Use the words in sentences and in writing', types: ['ga', 'so', 'ty', 'ms', 'st', 'dl', 'cu'] }
];

/** Интервалы по умолчанию: через сколько дней после урока рекомендуется каждая практика. */
export const DEFAULT_PLAN = [1, 3, 7];

/** Роль задания в уроке. */
export const ROLES = { class: { ru: 'Классная работа', en: 'Classwork' }, home: { ru: 'Домашняя работа', en: 'Homework' } };
