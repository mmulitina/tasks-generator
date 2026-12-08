// @ts-check
// Проверка данных задания, проверки преподавателя и абонементов.
import { str, isId, isDate, safeUrl, int, ValidationError } from './validate.js';
import { TASK_IDS } from './tasks.js';
import { LEVELS } from './constants.js';
import { cleanXp } from './xp.js';

export function cleanAssignment(D) {
  if (!D || typeof D !== 'object' || !isId(D.aid)) throw new ValidationError('Некорректное задание');
  const kind = D.kind === 'html' ? 'html' : 'words';
  const words = kind === 'html' ? [] : (Array.isArray(D.words) ? D.words : []).slice(0, 200)
    .map(w => ({ w: str(w && w.w, 80).trim(), t: str(w && w.t, 120).trim(), e: str(w && w.e, 300).trim() })).filter(w => w.w && w.t);
  if (kind === 'words' && words.length < 2) throw new ValidationError('Нужно минимум 2 слова');
  if (kind === 'html' && !isId(D.libId)) throw new ValidationError('Не указано HTML-упражнение');
  const plan = (Array.isArray(D.plan) ? D.plan : [1, 3, 7]).slice(0, 3).map(n => int(n, 0, 365, 0));
  while (plan.length < 3) plan.push(plan[plan.length - 1] || 0);
  if (!(plan[0] <= plan[1] && plan[1] <= plan[2])) throw new ValidationError('Интервалы должны идти по возрастанию');
  const out = {
    v: 3, kind, role: D.role === 'class' || D.role === 'home' ? D.role : '', topic: str(D.topic, 60).trim(), toDict: kind === 'words' && !!D.toDict, aid: D.aid, title: str(D.title, 120), date: isDate(D.date) ? D.date : '', level: LEVELS[D.level] ? D.level : 'mid', words,
    extras: (Array.isArray(D.extras) ? D.extras : []).slice(0, 30).map(x => ({ title: str(x && x.title, 120), url: safeUrl(x && x.url) })).filter(x => x.url),
    types: (Array.isArray(D.types) ? D.types : []).filter(t => TASK_IDS.includes(t)),
    nw: int(D.nw, 1, 30, 5), custom: (Array.isArray(D.custom) ? D.custom : []).slice(0, 20).map(x => str(x, 300).trim()).filter(Boolean),
    plan, showSub: !!D.showSub, xp: cleanXp(D.xp), pass: int(D.pass, 1, 100, 60)
  };
  if (isId(D.courseId)) Object.assign(out, { courseId: D.courseId, itemId: isId(D.itemId) ? D.itemId : '', moduleId: isId(D.moduleId) ? D.moduleId : '', order: int(D.order, 0, 9999, 0) });
  if (D.lid && isId(D.lid)) out.lid = D.lid;
  if (kind === 'html') out.libId = D.libId;
  return out;
}

/** Проверка преподавателя: m = оценки творческих ответов, a = «засчитать» для ошибок ввода, c = комментарии к практикам, g = итоговый комментарий. */
export function cleanReview(r) {
  const o = { m: {}, a: {}, c: {}, g: '' };
  if (!r || typeof r !== 'object') return o;
  const keyOk = k => /^[0-2]:\d{1,3}$/.test(k);
  Object.entries(r.m || {}).slice(0, 200).forEach(([k, v]) => { if (keyOk(k) && v) o.m[k] = { k: ['ok', 'half', 'bad', ''].includes(v.k) ? v.k : '', n: str(v.n, 600) }; });
  Object.keys(r.a || {}).slice(0, 300).forEach(k => { if (keyOk(k) && r.a[k]) o.a[k] = 1; });
  [0, 1, 2].forEach(k => { if (r.c && r.c[k]) o.c[k] = str(r.c[k], 2000); });
  o.g = str(r.g, 3000);
  // ручной балл за HTML-упражнение (если упражнение не отправляет результат само)
  if (r.h && Number(r.h.max) > 0) o.h = { score: Math.min(Number(r.h.max), Math.max(0, Number(r.h.score) || 0)), max: Math.min(1e4, Number(r.h.max)), at: Number(r.h.at) || Date.now() };
  return o;
}

export function cleanPacks(p) {
  return (Array.isArray(p) ? p : []).slice(-50).map(x => ({
    size: int(x && x.size, 1, 200, 8), price: int(x && x.price, 0, 1e7, 0),
    start: isDate(x && x.start) ? x.start : '', exp: isDate(x && x.exp) ? x.exp : '',
    lessons: (Array.isArray(x && x.lessons) ? x.lessons : []).slice(0, 400).map(l => {
      const o = { d: isDate(l && l.d) ? l.d : '', n: str(l && l.n, 120) };
      if (l && isId(l.lid)) o.lid = l.lid;
      return o;
    })
  }));
}
