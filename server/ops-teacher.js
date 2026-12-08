// Операции преподавателя (требуют входа). Каждая функция: (ctx, body) → результат.
import { rid, sha256 } from './crypto.js';
import { TASK_IDS, byId } from '../public/js/domain/tasks.js';
import { cleanLibItem, bytes } from '../public/js/domain/library.js';
import { cleanEntries } from '../public/js/domain/dictionary.js';
import { cleanRoadmap } from '../public/js/domain/roadmap.js';
import { cleanXp } from '../public/js/domain/xp.js';
import { cleanCourse, cleanRoad } from '../public/js/domain/course.js';
import { httpErr } from './http.js';
import { DEFAULT_SCHEMAS, SCHEMA_NAMES, cleanSchema, cleanValues } from '../public/js/domain/forms.js';
import { cleanAssignment, cleanReview, cleanPacks } from '../public/js/domain/assignment.js';
import { str, isId, isDate } from '../public/js/domain/validate.js';

/** Ручные начисления XP: [{id,date,reason,xp}], могут быть отрицательными. */
const cleanAdj = list => (Array.isArray(list) ? list : []).slice(-200).map(e => ({ id: isId(e && e.id) ? e.id : rid('x'), date: isDate(e && e.date) ? e.date : new Date().toISOString().slice(0, 10), reason: str(e && e.reason, 100).trim(), xp: cleanXp(e && e.xp, true) })).filter(e => Object.keys(e.xp).length);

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
  const [td, sd, ask, ans] = await store.mget(['tdict:' + sid, 'dict:' + sid, 'ask:' + sid, 'ans:' + sid]);
  const questions = ((ask && ask.items) || []).map(q => Object.assign({}, q, { answer: (ans || {})[q.id] || null }));
  return Object.assign({ roadmap: [] }, s, { asg, lessons, dict: { teacher: (td && td.entries) || [], student: (sd && sd.entries) || [] }, questions });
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

  async 't.load'({ store, env }) {
    const [fields, report, reflect] = await Promise.all(SCHEMA_NAMES.map(n => getSchema(store, n)));
    const students = {};
    let unreadable = 0; // записи в другом формате или под другим ключом шифрования (например, остались от старой версии)
    await Promise.all((await store.smembers('students')).map(async sid => {
      try { const b = await bundle(store, sid); if (b) students[sid] = b; } catch (e) { unreadable++; }
    }));
    // PUBLIC_BASE_URL (необязательно): адрес, от которого строятся ссылки учеников, например https://school.vercel.app
    const base = String((env && env.PUBLIC_BASE_URL) || '').trim().replace(/\/+$/, '');
    const libs = (await store.mget((await store.smembers('libs')).map(i => 'libm:' + i))).filter(Boolean);
    const courses = (await store.mget((await store.smembers('courses')).map(i => 'course:' + i))).filter(Boolean);
    const roads = (await store.mget((await store.smembers('roads')).map(i => 'road:' + i))).filter(Boolean);
    return { fields, report, reflect, students, libs, courses, roads, unreadable, baseUrl: /^https?:\/\/[^\s/]+$/.test(base) ? base : '' };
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
    if (p.roadmap != null) s.roadmap = cleanRoadmap(p.roadmap);
    if (p.xpAdj != null) s.xpAdj = cleanAdj(p.xpAdj);
    await store.put('stu:' + s.id, s);
    return { s: { id: s.id, name: s.name, fields: s.fields, packs: s.packs, archived: s.archived, roadmap: s.roadmap || [], xpAdj: s.xpAdj || [] } };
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
    await store.del(...aids.flatMap(a => ['asg:' + a, 'rev:' + a, 'snap:' + a]), ...lids.flatMap(l => ['les:' + l, 'refl:' + l]), 'aids:' + b.sid, 'lids:' + b.sid, 'stu:' + b.sid, 'tdict:' + b.sid, 'dict:' + b.sid, 'ask:' + b.sid, 'ans:' + b.sid);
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
    if (D.libId) await store.sadd('libuse:' + D.libId, D.aid);
    return { D };
  },

  async 't.delAsg'({ store }, b) {
    need(b.sid); need(b.aid);
    const old = await store.get('asg:' + b.aid);
    if (old && old.D && old.D.libId) await store.srem('libuse:' + old.D.libId, b.aid);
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
      xp: cleanXp(L.xp), report: cleanValues(await getSchema(store, 'report'), L.report), created: old ? old.created : now(), updated: now()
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


  // ----- библиотека заданий -----
  async 't.libSave'({ store, now }, b) {
    const item = cleanLibItem(b.item);
    const old = item.id ? await store.get('lib:' + item.id) : null;
    if (item.id && !old) throw httpErr(404, 'Элемент не найден');
    if (old && old.kind !== item.kind) throw httpErr(400, 'Нельзя менять тип элемента');
    if (item.kind === 'html' && item.html == null) {
      if (!old) throw httpErr(400, 'Загрузите HTML-файл');
      item.html = old.html;
    }
    if (old) item.usage = old.usage || 'exercise';
    item.id = item.id || rid('L');
    item.created = old ? old.created : now(); item.updated = now();
    await store.put('lib:' + item.id, item);
    const { html, ...meta } = item;
    const m = Object.assign(meta, { htmlSize: html ? bytes(html) : 0 });
    await store.put('libm:' + item.id, m);
    await store.sadd('libs', item.id);
    return { item: m };
  },

  async 't.libDel'({ store }, b) {
    need(b.id);
    let used = 0;
    for (const aid of await store.smembers('libuse:' + b.id)) { if (await store.get('asg:' + aid)) used++; else await store.srem('libuse:' + b.id, aid); }
    for (const sid of await store.smembers('libroad:' + b.id)) { const s = await store.get('stu:' + sid); if (s && s.roadmapLib === b.id) used++; else await store.srem('libroad:' + b.id, sid); }
    if (used) throw httpErr(409, 'Элемент назначен: ' + used + '. Сначала удалите задания или снимите маршрут.');
    await store.del('lib:' + b.id, 'libm:' + b.id, 'libuse:' + b.id, 'libroad:' + b.id);
    await store.srem('libs', b.id);
    return { ok: true };
  },

  /** Назначить набор слов или HTML-упражнение сразу нескольким ученикам. */
  async 't.assignLib'({ store, now }, b) {
    const item = await store.get('lib:' + need(b.libId));
    if (!item) throw httpErr(404, 'Элемент не найден');
    if (item.usage === 'roadmap') throw httpErr(400, 'Это интерактивный маршрут: назначьте его кнопкой «Назначить маршрутом»');
    const sids = (Array.isArray(b.sids) ? b.sids : []).slice(0, 50);
    if (!sids.length) throw httpErr(400, 'Выберите учеников');
    const created = [];
    for (const sid of sids) {
      need(sid);
      if (!(await store.get('stu:' + sid))) continue;
      const D = cleanAssignment({
        aid: rid('a'), kind: item.kind, role: b.role, topic: item.topic || item.title, toDict: b.toDict, title: item.title, date: b.date, level: b.level,
        words: item.words, libId: item.kind === 'html' ? item.id : undefined, plan: b.plan, showSub: false, nw: 5, custom: [], extras: [],
        xp: b.xp && typeof b.xp === 'object' ? b.xp : item.xp, pass: b.pass || item.pass,
        types: Array.isArray(b.types) && b.types.length ? b.types : TASK_IDS.filter(t => !byId[t].manual), lid: sids.length === 1 ? b.lid : undefined
      });
      await store.put('asg:' + D.aid, { D, created: now(), sid });
      await store.sadd('aids:' + sid, D.aid);
      if (D.libId) await store.sadd('libuse:' + D.libId, D.aid);
      created.push({ sid, aid: D.aid });
    }
    return { created };
  },

  /** Интерактивный маршрут (HTML из библиотеки) для учеников; libId = '' снимает маршрут. */
  async 't.assignRoadmap'({ store }, b) {
    const sids = (Array.isArray(b.sids) ? b.sids : []).slice(0, 50);
    if (!sids.length) throw httpErr(400, 'Выберите учеников');
    let item = null;
    if (b.libId) { item = await store.get('lib:' + need(b.libId)); if (!item || item.kind !== 'html' || item.usage !== 'roadmap') throw httpErr(404, 'Маршрут не найден'); }
    for (const sid of sids) {
      const s = await store.get('stu:' + need(sid));
      if (!s) continue;
      if (s.roadmapLib && s.roadmapLib !== (b.libId || '')) await store.srem('libroad:' + s.roadmapLib, sid);
      s.roadmapLib = b.libId || '';
      await store.put('stu:' + sid, s);
      if (b.libId) await store.sadd('libroad:' + b.libId, sid);
    }
    return { ok: true, libId: b.libId || '' };
  },

  /** Билет на 15 минут для предпросмотра HTML-упражнения (iframe → /api/page?t=...). */
  async 't.pageTicket'({ store }, b) {
    const item = await store.get('lib:' + need(b.libId));
    if (!item || item.kind !== 'html') throw httpErr(404, 'Элемент не найден');
    const t = rid('x', 18);
    await store.put('tix:' + sha256(t), { libId: item.id }, 900);
    return { t };
  },

  async 't.libGet'({ store }, b) {
    const item = await store.get('lib:' + need(b.id));
    if (!item) throw httpErr(404, 'Элемент не найден');
    return { item };
  },

  // ----- курсы -----
  async 't.courseSave'({ store, now }, b) {
    const c = cleanCourse(b.course), old = c.id ? await store.get('course:' + c.id) : null;
    if (c.id && !old) throw httpErr(404, 'Курс не найден');
    const ids = [...new Set(c.modules.flatMap(m => m.items.map(i => i.libId)))];
    const have = new Set((await store.mget(ids.map(i => 'libm:' + i))).filter(Boolean).map(x => x.id));
    c.modules.forEach(m => { m.items = m.items.filter(i => have.has(i.libId)); });
    c.id = c.id || rid('c'); c.created = old ? old.created : now(); c.updated = now();
    await store.put('course:' + c.id, c);
    await store.sadd('courses', c.id);
    return { course: c };
  },
  async 't.courseDel'({ store }, b) {
    need(b.id);
    await store.del('course:' + b.id);
    await store.srem('courses', b.id);
    return { ok: true };
  },
  /** Назначить курс: для каждого элемента создаётся задание (повторное назначение добавляет только новые элементы). */
  async 't.assignCourse'({ store, now }, b) {
    const c = await store.get('course:' + need(b.courseId));
    if (!c) throw httpErr(404, 'Курс не найден');
    const sids = (Array.isArray(b.sids) ? b.sids : []).slice(0, 50);
    if (!sids.length) throw httpErr(400, 'Выберите учеников');
    let created = 0;
    for (const sid of sids) {
      const s = await store.get('stu:' + need(sid));
      if (!s) continue;
      const have = new Set();
      for (const x of await store.mget((await store.smembers('aids:' + sid)).map(a => 'asg:' + a))) if (x && x.D.courseId === c.id) have.add(x.D.itemId);
      let order = 0;
      for (const m of c.modules) for (const it of m.items) {
        order++;
        if (have.has(it.id)) continue;
        const lib = await store.get('lib:' + it.libId);
        if (!lib || lib.usage === 'roadmap') continue;
        const D = cleanAssignment({
          aid: rid('a'), kind: lib.kind, role: b.role, topic: lib.topic || lib.title, toDict: lib.kind === 'words' && b.role === 'home', title: lib.title, date: b.date, level: 'mid',
          words: lib.words, libId: lib.kind === 'html' ? lib.id : undefined, plan: [1, 3, 7], showSub: false, nw: 5, custom: [], extras: [],
          types: TASK_IDS.filter(t => !byId[t].manual), xp: lib.xp, pass: lib.pass, courseId: c.id, moduleId: m.id, itemId: it.id, order
        });
        await store.put('asg:' + D.aid, { D, created: now(), sid });
        await store.sadd('aids:' + sid, D.aid);
        if (D.libId) await store.sadd('libuse:' + D.libId, D.aid);
        created++;
      }
      s.courses = [...new Set([...(s.courses || []), c.id])];
      await store.put('stu:' + sid, s);
    }
    return { created };
  },

  // ----- шаблоны интерактивных маршрутов -----
  async 't.roadSave'({ store, now }, b) {
    const r = cleanRoad(b.road), old = r.id ? await store.get('road:' + r.id) : null;
    if (r.id && !old) throw httpErr(404, 'Маршрут не найден');
    r.id = r.id || rid('p'); r.created = old ? old.created : now(); r.updated = now();
    await store.put('road:' + r.id, r);
    await store.sadd('roads', r.id);
    return { road: r };
  },
  async 't.roadDel'({ store }, b) {
    need(b.id);
    await store.del('road:' + b.id);
    await store.srem('roads', b.id);
    return { ok: true };
  },
  /** Отправить маршрут ученикам: станции копируются в маршрут ученика (первая «сейчас», остальные «в планах»). */
  async 't.assignRoad'({ store }, b) {
    const r = await store.get('road:' + need(b.roadId));
    if (!r) throw httpErr(404, 'Маршрут не найден');
    const sids = (Array.isArray(b.sids) ? b.sids : []).slice(0, 50);
    if (!sids.length) throw httpErr(400, 'Выберите учеников');
    for (const sid of sids) {
      const s = await store.get('stu:' + need(sid));
      if (!s) continue;
      s.roadmap = cleanRoadmap(r.stations.map((st, i) => ({ title: st.title, note: st.note, courseId: st.courseId, status: i === 0 ? 'now' : 'next' })));
      s.roadTpl = r.id;
      await store.put('stu:' + sid, s);
    }
    return { ok: true, count: sids.length };
  },

  // ----- словарь, вопросы -----
  async 't.dictSave'({ store }, b) {
    need(b.sid); await loadStudent(store, b.sid);
    const entries = cleanEntries(b.entries, 'teacher');
    await store.put('tdict:' + b.sid, { entries });
    return { entries };
  },

  async 't.answer'({ store, now }, b) {
    need(b.sid); need(b.qid); await loadStudent(store, b.sid);
    const ans = (await store.get('ans:' + b.sid)) || {};
    const text = str(b.text, 2000).trim();
    if (text) ans[b.qid] = { text, at: now() }; else delete ans[b.qid];
    await store.put('ans:' + b.sid, ans);
    return { answer: ans[b.qid] || null };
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
export const AUDITED = ['t.addStudent', 't.updateStudent', 't.rotateLink', 't.delStudent', 't.saveSchema', 't.saveAsg', 't.delAsg', 't.saveReview', 't.saveLesson', 't.delLesson', 't.export', 't.libSave', 't.libDel', 't.assignLib', 't.assignRoadmap', 't.courseSave', 't.courseDel', 't.assignCourse', 't.roadSave', 't.roadDel', 't.assignRoad', 't.dictSave', 't.answer'];
