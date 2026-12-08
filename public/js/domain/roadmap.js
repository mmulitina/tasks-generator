// @ts-check
// Маршрут обучения: пройденные, текущие и запланированные темы (ориентир для ученика).
import { str, isDate, isId } from './validate.js';

export const ROAD_STATUS = { done: 'Пройдено', now: 'Сейчас', next: 'В планах' };

export function cleanRoadmap(list) {
  return (Array.isArray(list) ? list : []).slice(0, 100).map(x => ({
    id: isId(x && x.id) ? x.id : 'r' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36),
    courseId: isId(x && x.courseId) ? x.courseId : '', title: str(x && x.title, 120).trim(), status: x && ROAD_STATUS[x.status] ? x.status : 'next', note: str(x && x.note, 300).trim(), date: isDate(x && x.date) ? x.date : ''
  })).filter(x => x.title);
}
