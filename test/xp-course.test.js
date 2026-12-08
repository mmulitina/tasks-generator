import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { setup } from './helpers.js';
import { cleanXp, parseXpString, assignmentXp, computeXp, levelInfo, xpTotal } from '../public/js/domain/xp.js';
import { parsePackage, buildPackage } from '../public/js/domain/package.js';

const HTML = '<!DOCTYPE html><html><head><title>Quiz</title></head><body><script>WT.report({score:8,max:10})</script></body></html>';
const words = [{ w: 'apple', t: 'яблоко', e: 'I eat an apple.' }, { w: 'ticket', t: 'билет', e: '' }, { w: 'luggage', t: 'багаж', e: '' }];
async function setupStudent() {
  const s = setup(), ck = await s.login(), st = (await s.call({ op: 't.addStudent', name: 'Eli' }, ck)).json.s;
  return Object.assign(s, { ck, st });
}

test('XP: очистка, разбор строки, уровни', () => {
  assert.deepEqual(cleanXp({ speaking: '12', grammar: -5, bogus: 9, writing: 99999, reading: 0 }), { speaking: 12, writing: 1000 });
  assert.deepEqual(parseXpString('speaking=10, Grammar: 5; nope=3, vocabulary=x'), { speaking: 10, grammar: 5 });
  assert.deepEqual(cleanXp({ speaking: -7 }, true), { speaking: -7 });
  assert.deepEqual(levelInfo(250), { level: 3, into: 50, need: 100 });
  assert.equal(xpTotal({ a: 1, b: 2 }), 3);
});

test('XP за задания: HTML по порогу, слова по третям, ручной балл', () => {
  const D = { kind: 'html', xp: { grammar: 10, accuracy: 6 }, pass: 70 };
  assert.equal(assignmentXp(D, { results: [{ score: 6, max: 10, at: 1 }] }, null), null, 'ниже порога');
  assert.deepEqual(assignmentXp(D, { results: [{ score: 8, max: 10, at: 5 }] }, null).xp, { grammar: 10, accuracy: 6 });
  assert.deepEqual(assignmentXp(D, { results: [{ score: 0, max: 0, at: 1 }] }, { h: { score: 9, max: 10, at: 9 } }).xp, { grammar: 10, accuracy: 6 }, 'ручной балл преподавателя');
  assert.equal(assignmentXp({ kind: 'html', xp: {} }, { results: [{ score: 10, max: 10 }] }, null), null, 'XP не задан');
  const W = { aid: 'a1', kind: 'words', xp: { vocabulary: 30 }, pass: 60, words };
  const mk = (fin, acc) => ({ fin, t: 1, man: {}, q: [{ t: 'ty', i: 0, st: 'ok' }], log: [{ qx: 0, i: 0, t: 'ty', ok: acc > 50, ms: 1 }] });
  const snap = { p: [mk(5, 100), mk(6, 0), mk(7, 100)] };
  assert.deepEqual(assignmentXp(W, snap, null).xp, { vocabulary: 20 }, 'две практики из трёх: 20 из 30');
});

test('XP: итоги по урокам, заданиям и ручным начислениям', () => {
  const r = computeXp({
    lessons: [{ title: 'L1', date: '2026-12-01', status: 'held', xp: { speaking: 15, fluency: 5 } }, { title: 'L2', date: '2026-12-02', status: 'planned', xp: { speaking: 99 } }],
    asgs: [{ D: { kind: 'html', title: 'Quiz', xp: { grammar: 10 }, pass: 60 }, snap: { results: [{ score: 9, max: 10, at: 3 }] } }],
    adj: [{ date: '2026-12-03', reason: 'Bonus', xp: { speaking: 10 } }, { date: '2026-12-04', reason: 'Fix', xp: { speaking: -50 } }]
  });
  assert.equal(r.totals.speaking, 0, 'итог не уходит в минус (15 + 10 - 50)');
  assert.equal(r.totals.fluency, 5); assert.equal(r.totals.grammar, 10);
  assert.equal(r.log.length, 4); assert.equal(r.log[0].src, 'adj');
});

test('пакеты .wt.md: элемент, слова, курс, ошибки', () => {
  const el = parsePackage('---\nwt: 1\nkind: html\ntitle: Present perfect\ntopic: Tenses\nlevel: B1\ntags: grammar\nxp: grammar=10, accuracy=4\npass: 70\n---\n\n```html\n' + HTML + '\n```\n');
  assert.equal(el.type, 'element'); assert.equal(el.item.title, 'Present perfect'); assert.deepEqual(el.item.xp, { grammar: 10, accuracy: 4 });
  assert.equal(el.item.pass, 70); assert.deepEqual(el.item.tags, ['B1', 'grammar']); assert.ok(el.item.html.includes('WT.report'));
  const w = parsePackage('---\nwt: 1\nkind: words\ntitle: Travel\n---\n```words\napple - яблоко | I eat an apple.\nticket - билет\n```');
  assert.equal(w.item.kind, 'words'); assert.equal(w.item.words.length, 2); assert.equal(w.item.words[0].e, 'I eat an apple.');
  const c = parsePackage('---\nwt: 1\nkind: course\ntitle: B1 start\nlevel: B1\n---\n# Module: Tenses\n\n## Item: Quiz\n- type: html\n- xp: grammar=8\n\n```html\n' + HTML + '\n```\n\n## Item: Travel words\n- type: words\n- topic: Travel\n\n```words\napple - яблоко\nticket - билет\n```\n\n# Module: Extra\n\n## Item: Map\n- type: html\n- usage: roadmap\n\n```html\n<html></html>\n```\n');
  assert.equal(c.type, 'course'); assert.equal(c.course.modules.length, 2); assert.equal(c.course.modules[0].items.length, 2);
  assert.equal(c.course.modules[0].items[0].xp.grammar, 8); assert.equal(c.course.modules[1].items[0].usage, 'roadmap');
  assert.throws(() => parsePackage('no front matter'), /метаданных/);
  assert.throws(() => parsePackage('---\nkind: html\ntitle: x\n---\nnothing'), /блока кода/);
  const back = parsePackage(buildPackage({ kind: 'html', title: 'Round', topic: 'T', tags: ['a'], xp: { grammar: 3 }, pass: 60, html: HTML }));
  assert.equal(back.item.title, 'Round'); assert.equal(back.item.xp.grammar, 3);
  for (const f of ['present-perfect-b1.wt.md', 'travel-vocabulary.wt.md', 'b1-starter-course.wt.md']) {
    const p = new URL('../examples/' + f, import.meta.url).pathname;
    if (fs.existsSync(p)) assert.ok(parsePackage(fs.readFileSync(p, 'utf8')), f + ' разбирается');
  }
});

test('курс: сборка, назначение, повторное назначение добавляет только новое', async () => {
  const { call, ck, st } = await setupStudent();
  const lib1 = (await call({ op: 't.libSave', item: { kind: 'html', title: 'Quiz 1', html: HTML, xp: { grammar: 10 } } }, ck)).json.item;
  const lib2 = (await call({ op: 't.libSave', item: { kind: 'words', title: 'Travel', topic: 'Travel', words, xp: { vocabulary: 9 } } }, ck)).json.item;
  assert.deepEqual(lib1.xp, { grammar: 10 });
  const c = (await call({ op: 't.courseSave', course: { title: 'Start', level: 'B1', modules: [{ title: 'Module 1', items: [{ libId: lib1.id }, { libId: 'missing-lib-id-zzz' }] }, { title: 'Module 2', items: [{ libId: lib2.id }] }] } }, ck)).json.course;
  assert.equal(c.modules[0].items.length, 1, 'несуществующие элементы отбрасываются');
  assert.equal((await call({ op: 't.courseSave', course: { title: '' } }, ck)).status, 400);
  assert.equal((await call({ op: 't.assignCourse', courseId: c.id, sids: [st.id], role: 'home', date: '2026-12-05' }, ck)).json.created, 2);
  const cab = (await call({ op: 's.cab', tok: st.token })).json;
  assert.equal(cab.courses.length, 1); assert.equal(cab.courses[0].modules[1].items[0].title, 'Travel');
  assert.deepEqual(cab.asgs.map(a => a.D.order).sort(), [1, 2]);
  assert.ok(cab.asgs.every(a => a.D.courseId === c.id && a.D.role === 'home'));
  assert.equal(cab.asgs.find(a => a.D.kind === 'words').D.toDict, true, 'слова домашней работы идут в словарь');
  assert.equal(cab.dict.length, 3);
  const lib3 = (await call({ op: 't.libSave', item: { kind: 'html', title: 'Quiz 2', html: HTML } }, ck)).json.item;
  const c2 = (await call({ op: 't.courseSave', course: Object.assign({}, c, { modules: [c.modules[0], c.modules[1], { title: 'Module 3', items: [{ libId: lib3.id }] }] }) }, ck)).json.course;
  assert.equal((await call({ op: 't.assignCourse', courseId: c2.id, sids: [st.id] }, ck)).json.created, 1, 'добавился только новый элемент');
  assert.equal((await call({ op: 's.cab', tok: st.token })).json.asgs.length, 3);
  assert.equal((await call({ op: 't.load' }, ck)).json.courses.length, 1);
  assert.equal((await call({ op: 't.courseDel', id: c.id }, ck)).status, 200);
});

test('XP на сервере: урок, задание и ручное начисление попадают в кабинет ученика', async () => {
  const { call, ck, st } = await setupStudent();
  await call({ op: 't.saveLesson', sid: st.id, lesson: { date: '2026-12-01', title: 'Lesson', status: 'held', xp: { speaking: 20, listening: 10, bogus: 5 } } }, ck);
  await call({ op: 't.saveLesson', sid: st.id, lesson: { date: '2026-12-02', title: 'Planned', status: 'planned', xp: { speaking: 50 } } }, ck);
  const lib = (await call({ op: 't.libSave', item: { kind: 'html', title: 'Quiz', html: HTML, xp: { grammar: 12 } } }, ck)).json.item;
  const aid = (await call({ op: 't.assignLib', libId: lib.id, sids: [st.id], role: 'class' }, ck)).json.created[0].aid;
  assert.equal((await call({ op: 's.cab', tok: st.token })).json.xp.totals.grammar, 0, 'пока не выполнено');
  await call({ op: 's.htmlResult', tok: st.token, aid, result: { score: 9, max: 10 } });
  await call({ op: 't.updateStudent', sid: st.id, patch: { xpAdj: [{ date: '2026-12-03', reason: 'Great speaking', xp: { speaking: 5, fluency: 7 } }] } }, ck);
  const xp = (await call({ op: 's.cab', tok: st.token })).json.xp;
  assert.equal(xp.totals.speaking, 25, '20 за урок + 5 бонус; запланированный урок не считается');
  assert.equal(xp.totals.listening, 10); assert.equal(xp.totals.grammar, 12); assert.equal(xp.totals.fluency, 7);
  assert.deepEqual(xp.log.map(l => l.src).sort(), ['adj', 'asg', 'lesson']);
  assert.equal((await call({ op: 't.load' }, ck)).json.students[st.id].xpAdj.length, 1);
});

test('маршруты-шаблоны: сохранение и отправка ученикам', async () => {
  const { call, ck, st } = await setupStudent();
  const lib = (await call({ op: 't.libSave', item: { kind: 'words', title: 'W', words } }, ck)).json.item;
  const c = (await call({ op: 't.courseSave', course: { title: 'C', modules: [{ title: 'M', items: [{ libId: lib.id }] }] } }, ck)).json.course;
  const r = (await call({ op: 't.roadSave', road: { title: 'B1 path', level: 'B1', stations: [{ title: 'Present Simple' }, { title: 'Past Simple', note: 'Irregular', courseId: c.id }, { title: '' }] } }, ck)).json.road;
  assert.equal(r.stations.length, 2);
  assert.equal((await call({ op: 't.assignRoad', roadId: r.id, sids: [] }, ck)).status, 400);
  assert.equal((await call({ op: 't.assignRoad', roadId: r.id, sids: [st.id] }, ck)).json.count, 1);
  const cab = (await call({ op: 's.cab', tok: st.token })).json;
  assert.deepEqual(cab.roadmap.map(x => x.status), ['now', 'next']); assert.equal(cab.roadmap[1].courseId, c.id);
  assert.equal((await call({ op: 't.roadDel', id: r.id }, ck)).status, 200);
  assert.equal((await call({ op: 't.load' }, ck)).json.roads.length, 0);
});
