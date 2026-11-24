// Операции преподавателя (требуют входа). Каждая функция: (ctx, body) → результат.
import { rid, sha256 } from './crypto.js';
import { httpErr } from './http.js';
import { DEFAULT_SCHEMAS, SCHEMA_NAMES, cleanSchema, cleanValues } from '../public/js/domain/forms.js';
import { cleanAssignment, cleanReview, cleanPacks } from '../public/js/domain/assignment.js';
import { str, isId, isDate } from '../public/js/domain/validate.js';

export const getSchema = async (store, name) => (await store.get('cfg:' + name)) || DEFAULT_SCHEMAS[name];
const need = id => { if (!isId(id)) throw httpErr(400, 'Некорректный идентификатор'); return id; };
const newToken = () => rid('t', 24);

async function loadStudent(store, sid) {
  const s = await store.get('stu:' + need(sid));
  if (!s) throw httpErr(404, 'Ученик не найден');
  return s;
}

/** Ученик со всеми заданиями, результатами, проверками и уроками. */
export async function bundle(store, sid) {
  const s = await store.get('stu:' + sid);
  if (!s) return null;
  const [aids, lids] = await Promise.all([store.smembers('aids:' + sid), store.smembers('lids:' + sid)]);
  const vals = await store.mget([...aids.flatMap(a => ['asg:' + a, 'rev:' + a, 'snap:' + a]), ...lids.flatMap(l => ['les:' + l, 'refl:' + l])]);
  const asg = {}, lessons = {}, off = aids.length * 3;
  aids.forEach((a, i) => { const [x, rv, sn] = vals.slice(i * 3, i * 3 + 3); if (x) asg[a] = { D: x.D, created: x.created, review: rv || undefined, snap: sn || undefined }; });
  lids.forEach((l, i) => { const x = vals[off + i * 2], r = vals[off + i * 2 + 1]; if (x) lessons[l] = Object.assign({}, x, { reflection: r || undefined }); });
  return Object.assign({}, s, { asg, lessons });
}

/** Списание занятия из абонемента: «проведён» добавляет запись в абонемент, «запланирован» убирает. */
function syncPack(s, les) {
  const packs = s.packs || [];
  let idx = -1, li = -1;
  packs.forEach((p, i) => { const j = p.lessons.findIndex(l => l.lid === les.id); if (j >= 0) { idx = i; li = j; } });
  if (les.status === 'held') {
    const rec = { d: les.date, n: les.title, lid: les.id };
    if (idx >= 0) { packs[idx].lessons[li] = rec; return null; }
    const p = packs[packs.length - 1];
    if (p && p.lessons.length < p.size) { p.lessons.push(rec); return null; }
    return p ? 'Абонемент закончился: урок не списан' : 'Нет абонемента: урок не списан';
  }
  if (idx >= 0) packs[idx].lessons.splice(li, 1);
  return null;
}

export const teacherOps = {
  async 't.me'() { return { ok: true }; },

  async 't.load'({ store }) {
    const [fields, report, reflect] = await Promise.all(SCHEMA_NAMES.map(n => getSchema(store, n)));
    const students = {};
    await Promise.all((await store.smembers('students')).map(async sid => { const b = await bundle(store, sid); if (b) students[sid] = b; }));
    return { fields, report, reflect, students };
  },

  async 't.addStudent'({ store, now }, b) {
    const name = str(b.name, 60).trim();
    if (!name) throw httpErr(400, 'Введите имя');
    const fields = cleanValues(await getSchema(store, 'fields'), b.fields);
    const s = { id: rid('s'), name, fields, packs: [], archived: false, created: now(), token: newToken() };
    await store.put('stu:' + s.id, s);
    await store.putRaw('tok:' + sha256(s.token), s.id);
    await store.sadd('students', s.id);
    return { s };
  },

  async 't.updateStudent'({ store }, b) {
    const s = await loadStudent(store, b.sid), p = b.patch || {};
    if (p.name != null) s.name = str(p.name, 60).trim() || s.name;
    if (p.fields != null) s.fields = Object.assign({}, s.fields, cleanValues(await getSchema(store, 'fields'), p.fields));
    if (p.packs != null) s.packs = cleanPacks(p.packs);
    if (p.archived != null) s.archived = !!p.archived;
    await store.put('stu:' + s.id, s);
    return { s: { id: s.id, name: s.name, fields: s.fields, packs: s.packs, archived: s.archived } };
  },

  /** Новая секретная ссылка: старая сразу перестаёт работать. */
  async 't.rotateLink'({ store }, b) {
    const s = await loadStudent(store, b.sid);
    await store.del('tok:' + sha256(s.token));
    s.token = newToken();
    await store.put('stu:' + s.id, s);
    await store.putRaw('tok:' + sha256(s.token), s.id);
    return { token: s.token };
  },

  async 't.delStudent'({ store }, b) {
    need(b.sid);
    const s = await store.get('stu:' + b.sid);
    const [aids, lids] = await Promise.all([store.smembers('aids:' + b.sid), store.smembers('lids:' + b.sid)]);
    await store.del(...aids.flatMap(a => ['asg:' + a, 'rev:' + a, 'snap:' + a]), ...lids.flatMap(l => ['les:' + l, 'refl:' + l]), 'aids:' + b.sid, 'lids:' + b.sid, 'stu:' + b.sid);
    if (s) await store.del('tok:' + sha256(s.token));
    await store.srem('students', b.sid);
    return { ok: true };
  },

  async 't.saveSchema'({ store }, b) {
    if (!SCHEMA_NAMES.includes(b.name)) throw httpErr(400, 'Неизвестная схема');
    const defs = cleanSchema(b.defs);
    await store.put('cfg:' + b.name, defs);
    return { defs };
  },

  async 't.saveAsg'({ store, now }, b) {
    need(b.sid);
    await loadStudent(store, b.sid);
    const D = cleanAssignment(b.D);
    await store.put('asg:' + D.aid, { D, created: Number(b.created) || now(), sid: b.sid });
    await store.sadd('aids:' + b.sid, D.aid);
    return { D };
  },

  async 't.delAsg'({ store }, b) {
    need(b.sid); need(b.aid);
    await store.del('asg:' + b.aid, 'rev:' + b.aid, 'snap:' + b.aid);
    await store.srem('aids:' + b.sid, b.aid);
    return { ok: true };
  },

  async 't.saveReview'({ store }, b) {
    need(b.aid);
    if (!(await store.get('asg:' + b.aid))) throw httpErr(404, 'Задание не найдено');
    await store.put('rev:' + b.aid, cleanReview(b.review));
    return { ok: true };
  },

  async 't.saveLesson'({ store, now }, b) {
    need(b.sid);
    const s = await loadStudent(store, b.sid), L = b.lesson || {};
    if (!isDate(L.date)) throw httpErr(400, 'Укажите дату урока');
    const id = L.id ? need(L.id) : rid('l');
    const old = L.id ? await store.get('les:' + id) : null;
    if (L.id && (!old || old.sid !== b.sid)) throw httpErr(404, 'Урок не найден');
    const les = {
      id, sid: b.sid, date: L.date, title: str(L.title, 120).trim(), status: L.status === 'held' ? 'held' : 'planned', published: !!L.published,
      report: cleanValues(await getSchema(store, 'report'), L.report), created: old ? old.created : now(), updated: now()
    };
    await store.put('les:' + id, les);
    await store.sadd('lids:' + b.sid, id);
    const warn = syncPack(s, les);
    await store.put('stu:' + s.id, s);
    return { lesson: les, packs: s.packs, warn };
  },

  async 't.delLesson'({ store }, b) {
    need(b.sid); need(b.lid);
    const s = await loadStudent(store, b.sid);
    (s.packs || []).forEach(p => { p.lessons = p.lessons.filter(l => l.lid !== b.lid); });
    await store.put('stu:' + s.id, s);
    await store.del('les:' + b.lid, 'refl:' + b.lid);
    await store.srem('lids:' + b.sid, b.lid);
    return { packs: s.packs };
  },

  /** Выгрузка всех данных (или одного ученика) в открытом виде: право на доступ к данным и резервная копия. */
  async 't.export'({ store }, b) {
    const sids = b.sid ? [need(b.sid)] : await store.smembers('students');
    const students = {};
    for (const sid of sids) { const x = await bundle(store, sid); if (x) students[sid] = x; }
    const schemas = {};
    for (const n of SCHEMA_NAMES) schemas[n] = await getSchema(store, n);
    return { exportedAt: new Date().toISOString(), schemas, students };
  },

  async 't.audit'({ store }) { return { entries: await store.audit(100) }; }
};

/** Операции, которые попадают в журнал действий (без содержимого, только что и над чем). */
export const AUDITED = ['t.addStudent', 't.updateStudent', 't.rotateLink', 't.delStudent', 't.saveSchema', 't.saveAsg', 't.delAsg', 't.saveReview', 't.saveLesson', 't.delLesson', 't.export'];
