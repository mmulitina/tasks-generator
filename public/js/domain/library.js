// @ts-check
// Библиотека заданий: готовые тематические наборы слов и HTML-упражнения, которые назначаются ученикам.
import { str, isId, int, ValidationError } from './validate.js';
import { cleanXp } from './xp.js';

export const MAX_HTML_BYTES = 380000; // ограничение Upstash на размер записи (зашифрованная запись больше исходной)
export const bytes = s => new TextEncoder().encode(String(s)).length;

/** Проверка и очистка элемента библиотеки. Для html поле html обязательно при создании. */
export function cleanLibItem(x) {
  if (!x || typeof x !== 'object') throw new ValidationError('Пустой элемент');
  const kind = x.kind === 'html' ? 'html' : 'words';
  const tags = (Array.isArray(x.tags) ? x.tags : String(x.tags || '').split(',')).map(t => str(t, 30).trim()).filter(Boolean).slice(0, 12);
  const out = { id: isId(x.id) ? x.id : '', usage: kind === 'html' && x.usage === 'roadmap' ? 'roadmap' : 'exercise', kind, title: str(x.title, 120).trim(), topic: str(x.topic, 60).trim(), tags, notes: str(x.notes, 1000), xp: cleanXp(x.xp), pass: int(x.pass, 1, 100, 60) };
  if (!out.title) throw new ValidationError('Введите название');
  if (kind === 'words') {
    const words = (Array.isArray(x.words) ? x.words : []).slice(0, 200).map(w => ({ w: str(w && w.w, 80).trim(), t: str(w && w.t, 120).trim(), e: str(w && w.e, 300).trim() })).filter(w => w.w && w.t);
    if (words.length < 2) throw new ValidationError('В наборе нужно минимум 2 слова');
    out.words = words;
  } else if (x.html != null) {
    const html = String(x.html);
    if (bytes(html) > MAX_HTML_BYTES) throw new ValidationError('Файл слишком большой (максимум ' + Math.round(MAX_HTML_BYTES / 1000) + ' КБ)');
    if (!/<[a-z!][\s\S]*>/i.test(html)) throw new ValidationError('Это не похоже на HTML-файл');
    out.html = html;
  }
  return out;
}

/** Предупреждения для загруженного HTML (показываются преподавателю до сохранения). */
export function htmlWarnings(html, usage = 'exercise') {
  const w = [];
  if (usage === 'roadmap') { if (!/WT\s*\.\s*onPath\s*\(/.test(html)) w.push('В файле нет WT.onPath(...): маршрут не сможет показывать статусы тем ученика (пройдено / сейчас / в планах). См. HTML-TASKS.md.'); }
  else if (!/WT\s*\.\s*report\s*\(/.test(html)) w.push('В файле нет вызова WT.report(...): результаты не попадут в статистику автоматически. Ученик сможет нажать «Я закончил(а)», а баллы вы поставите вручную. См. HTML-TASKS.md.');
  if (/localStorage|sessionStorage|indexedDB/.test(html)) w.push('Файл использует localStorage/IndexedDB: внутри платформы они заменены временной памятью, прогресс не сохранится между открытиями.');
  if (/\b(fetch|XMLHttpRequest|WebSocket)\b/.test(html)) w.push('Файл делает сетевые запросы: платформа их блокирует.');
  const hosts = [...html.matchAll(/(?:src|href)\s*=\s*["']https?:\/\/([^/"']+)/gi)].map(m => m[1].toLowerCase());
  const bad = [...new Set(hosts.filter(h => !/^(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(h)))];
  if (bad.length) w.push('Внешние ресурсы с этих адресов не загрузятся (разрешены только cdnjs, jsdelivr и Google Fonts): ' + bad.slice(0, 5).join(', '));
  return w;
}
