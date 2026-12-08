// @ts-check
// Пакеты элементов в формате Markdown (.wt.md): метаданные + HTML (или слова) в одном файле. Их отдают навыки (skills) и принимает Библиотека.
//
// Один элемент:
//   ---
//   wt: 1
//   kind: html | words | roadmap
//   title: Название
//   topic: Тема
//   level: B1
//   tags: grammar, tenses
//   xp: grammar=10, accuracy=5
//   pass: 60
//   ---
//   ```html   (или ```words)
//   ...
//   ```
// Курс: kind: course, затем «# Module: …» и «## Item: …» с пунктами «- type: html» и блоком кода.
import { parseXpString } from './xp.js';

/** Метаданные в формате «ключ: значение» (строки между --- или маркированные пункты). */
function kv(lines) {
  const o = {};
  for (const l of lines) { const m = l.match(/^\s*(?:-\s*)?([a-zA-Z_][\w-]*)\s*:\s*(.*)$/); if (m) o[m[1].toLowerCase()] = m[2].trim(); }
  return o;
}
function block(text) {
  const m = text.match(/```(html|words)[^\n]*\n([\s\S]*?)\n```/);
  return m ? { lang: m[1], body: m[2] } : null;
}
function element(meta, blk) {
  const lang = blk && blk.lang, kind = lang === 'words' ? 'words' : lang === 'html' ? 'html' : (meta.kind === 'words' ? 'words' : 'html');
  const usage = meta.kind === 'roadmap' || meta.type === 'roadmap' || meta.usage === 'roadmap' ? 'roadmap' : 'exercise';
  const item = {
    kind, usage: kind === 'html' ? usage : undefined, title: meta.title || '', topic: meta.topic || '', level: meta.level || '', tags: [meta.level, ...(meta.tags || '').split(',')].map(t => (t || '').trim()).filter(Boolean),
    xp: parseXpString(meta.xp), pass: meta.pass ? Math.min(100, Math.max(1, Number(meta.pass) || 60)) : undefined, notes: meta.notes || ''
  };
  if (kind === 'html') item.html = blk ? blk.body : '';
  else item.words = (blk ? blk.body : '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const [a, ...r] = l.split(/\s*\|\s*/), p = a.split(/\s+[-–—]\s+|\t|\s*;\s*|\s*=\s*/);
    return p.length < 2 ? null : { w: p[0].trim(), t: p.slice(1).join(', ').trim(), e: r.join(' | ').trim() };
  }).filter(Boolean);
  return item;
}

/**
 * Разбор пакета. Возвращает {type:'element', item} или {type:'course', course:{title,description,level,tags,modules:[{title,items:[item]}]}}.
 * Бросает Error с понятным текстом, если формат нарушен.
 */
export function parsePackage(text) {
  const src = String(text || '').replace(/\r\n/g, '\n');
  const fm = src.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!fm) throw new Error('В начале файла нет блока метаданных между строками ---');
  const meta = kv(fm[1].split('\n')), body = src.slice(fm[0].length);
  if (meta.kind === 'course') {
    const course = { title: meta.title || '', description: meta.description || '', level: meta.level || '', tags: (meta.tags || '').split(',').map(t => t.trim()).filter(Boolean), modules: [] };
    let mod = null;
    for (const part of body.split(/^(?=# Module:|## Item:)/m)) {
      const mh = part.match(/^# Module:\s*(.+)$/m);
      if (part.startsWith('# Module:')) { mod = { title: (mh ? mh[1] : 'Module').trim(), items: [] }; course.modules.push(mod); continue; }
      const ih = part.match(/^## Item:\s*(.+)$/m);
      if (ih) {
        if (!mod) { mod = { title: 'Module', items: [] }; course.modules.push(mod); }
        const head = part.slice(0, part.indexOf('```') >= 0 ? part.indexOf('```') : part.length).split('\n').slice(1);
        const blk = block(part), m = kv(head);
        if (!blk) throw new Error('У элемента «' + ih[1].trim() + '» нет блока ```html или ```words');
        const it = element(Object.assign({ title: ih[1].trim() }, m), blk);
        it.title = m.title || ih[1].trim();
        mod.items.push(it);
      }
    }
    if (!course.title) throw new Error('В пакете курса не указан title');
    if (!course.modules.some(m => m.items.length)) throw new Error('В курсе нет элементов (## Item: …)');
    return { type: 'course', course };
  }
  const blk = block(body);
  if (!blk) throw new Error('В файле нет блока кода ```html или ```words');
  const item = element(meta, blk);
  if (!item.title) throw new Error('В метаданных не указан title');
  return { type: 'element', item };
}

/** Собрать .wt.md из элемента библиотеки (для скачивания). */
export function buildPackage(item) {
  const xp = Object.entries(item.xp || {}).map(([k, v]) => k + '=' + v).join(', ');
  const head = ['---', 'wt: 1', 'kind: ' + (item.usage === 'roadmap' ? 'roadmap' : item.kind), 'title: ' + item.title, item.topic ? 'topic: ' + item.topic : '', item.tags && item.tags.length ? 'tags: ' + item.tags.join(', ') : '', xp ? 'xp: ' + xp : '', item.pass ? 'pass: ' + item.pass : '', '---'].filter(Boolean);
  const body = item.kind === 'words' ? '```words\n' + (item.words || []).map(w => w.w + ' - ' + w.t + (w.e ? ' | ' + w.e : '')).join('\n') + '\n```\n' : '```html\n' + (item.html || '') + '\n```\n';
  return head.join('\n') + '\n\n' + body;
}
