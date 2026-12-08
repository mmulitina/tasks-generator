// @ts-check
// Курсы (модули из элементов библиотеки) и шаблоны интерактивных маршрутов.
import { str, isId } from './validate.js';

const newId = p => p + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
const LEVELS = ['', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export function cleanCourse(c) {
  const out = {
    id: isId(c && c.id) ? c.id : '', title: str(c && c.title, 120).trim(), description: str(c && c.description, 600).trim(),
    level: LEVELS.includes(c && c.level) ? c.level : '', tags: (Array.isArray(c && c.tags) ? c.tags : String((c && c.tags) || '').split(',')).map(t => str(t, 30).trim()).filter(Boolean).slice(0, 10), modules: []
  };
  if (!out.title) throw Object.assign(new Error('Введите название курса'), { status: 400, expose: true });
  for (const m of (Array.isArray(c.modules) ? c.modules : []).slice(0, 30)) {
    const items = (Array.isArray(m && m.items) ? m.items : []).slice(0, 60).filter(it => it && isId(it.libId)).map(it => ({ id: isId(it.id) ? it.id : newId('i'), libId: it.libId }));
    out.modules.push({ id: isId(m && m.id) ? m.id : newId('m'), title: str(m && m.title, 100).trim() || 'Module', items });
  }
  return out;
}

export function cleanRoad(r) {
  const out = { id: isId(r && r.id) ? r.id : '', title: str(r && r.title, 120).trim(), level: LEVELS.includes(r && r.level) ? r.level : '', stations: [] };
  if (!out.title) throw Object.assign(new Error('Введите название маршрута'), { status: 400, expose: true });
  for (const s of (Array.isArray(r.stations) ? r.stations : []).slice(0, 60)) {
    const title = str(s && s.title, 120).trim();
    if (title) out.stations.push({ id: isId(s.id) ? s.id : newId('r'), title, note: str(s.note, 300).trim(), courseId: isId(s.courseId) ? s.courseId : '' });
  }
  return out;
}
