import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { servePage, PAGE_CSP } from '../server/page.js';
import { cleanLibItem, htmlWarnings } from '../public/js/domain/library.js';
import { derive, mergeDict, cleanEntries } from '../public/js/domain/dictionary.js';
import { cleanRoadmap } from '../public/js/domain/roadmap.js';
import { summs } from '../public/js/domain/stats.js';

const WORDS = [{ w: 'apple', t: 'яблоко', e: 'I eat an apple.' }, { w: 'journey', t: 'путешествие', e: '' }, { w: 'ticket', t: 'билет', e: 'I lost my ticket.' }];
const HTML = '<!DOCTYPE html><html><head><title>Past simple</title></head><body><button onclick="WT.report({score:7,max:10})">done</button></body></html>';

async function twoStudents() {
  const s = setup(), ck = await s.login();
  const a = (await s.call({ op: 't.addStudent', name: 'A' }, ck)).json.s, b = (await s.call({ op: 't.addStudent', name: 'B' }, ck)).json.s;
  return Object.assign(s, { ck, a, b });
}

test('библиотека: набор слов назначается нескольким ученикам, слова попадают в словарь', async () => {
  const { call, ck, a, b } = await twoStudents();
  const item = (await call({ op: 't.libSave', item: { kind: 'words', title: 'Travel', topic: 'Travel', tags: 'trip, B1', words: WORDS } }, ck)).json.item;
  assert.deepEqual(item.tags, ['trip', 'B1']);
  assert.equal((await call({ op: 't.libSave', item: { kind: 'words', title: 'x', words: [WORDS[0]] } }, ck)).status, 400, 'нужно минимум 2 слова');
  const r = (await call({ op: 't.assignLib', libId: item.id, sids: [a.id, b.id], role: 'home', toDict: true, date: '2026-11-28' }, ck)).json;
  assert.equal(r.created.length, 2);
  const cab = (await call({ op: 's.cab', tok: a.token })).json;
  assert.equal(cab.asgs.length, 1); assert.equal(cab.asgs[0].D.role, 'home');
  assert.equal(cab.dict.length, 3); assert.equal(cab.dict[0].tag, 'Travel'); assert.equal(cab.dict[0].src, 'hw');
  const load = (await call({ op: 't.load' }, ck)).json;
  assert.equal(load.libs.length, 1); assert.ok(!('html' in load.libs[0]), 'в списке библиотеки нет тел HTML');
});

test('словарь: слова ученика и преподавателя, приоритет и очистка', async () => {
  const { call, ck, a } = await twoStudents();
  const s1 = await call({ op: 's.dictSave', tok: a.token, entries: [{ w: 'cat', t: 'кот', e: 'My cat', tag: 'pets' }, { w: 'CAT', t: 'дубль' }, { w: '', t: 'x' }] });
  assert.equal(s1.json.entries.length, 1, 'дубли и пустые слова отбрасываются');
  await call({ op: 't.dictSave', sid: a.id, entries: [{ w: 'cat', t: 'кошка (от преподавателя)' }, { w: 'dog', t: 'собака' }] }, ck);
  const cab = (await call({ op: 's.cab', tok: a.token })).json;
  assert.equal(cab.dict.length, 2);
  assert.equal(cab.dict.find(e => e.w === 'cat').t, 'кошка (от преподавателя)', 'слово преподавателя важнее');
  assert.equal((await call({ op: 's.dictSave', tok: 'x'.repeat(24), entries: [] })).status, 404);
});

test('HTML-упражнение: файл, билет, изоляция, результат в статистике', async () => {
  const { call, ck, a, b, store } = await twoStudents();
  assert.equal((await call({ op: 't.libSave', item: { kind: 'html', title: 'Past simple' } }, ck)).status, 400, 'без файла нельзя');
  assert.equal((await call({ op: 't.libSave', item: { kind: 'html', title: 'x', html: 'просто текст' } }, ck)).status, 400);
  const item = (await call({ op: 't.libSave', item: { kind: 'html', title: 'Past simple', topic: 'Grammar', html: HTML } }, ck)).json.item;
  assert.ok(item.htmlSize > 50);
  const edited = (await call({ op: 't.libSave', item: { id: item.id, kind: 'html', title: 'Past simple 2' } }, ck)).json.item;
  assert.equal(edited.title, 'Past simple 2'); assert.equal(edited.htmlSize, item.htmlSize, 'файл сохраняется при правке названия');

  const t = (await call({ op: 't.pageTicket', libId: item.id }, ck)).json.t;
  const page = await servePage({ store, t });
  assert.equal(page.status, 200);
  assert.match(page.body, /window\.WT=\{report/, 'мост WT.report внедрён');
  assert.equal(page.headers['Content-Security-Policy'], PAGE_CSP);
  assert.match(PAGE_CSP, /^sandbox allow-scripts/); assert.match(PAGE_CSP, /connect-src 'none'/);
  assert.equal((await servePage({ store, t: 'x'.repeat(30) })).status, 404);

  const { created } = (await call({ op: 't.assignLib', libId: item.id, sids: [a.id], role: 'class' }, ck)).json;
  const aid = created[0].aid;
  assert.equal((await call({ op: 's.pageTicket', tok: b.token, aid })).status, 404, 'чужой ученик не получает билет');
  const st = (await call({ op: 's.pageTicket', tok: a.token, aid })).json.t;
  assert.equal((await servePage({ store, t: st })).status, 200);
  const res = await call({ op: 's.htmlResult', tok: a.token, aid, result: { score: 99, max: 10, detail: 'x'.repeat(900) } });
  assert.equal(res.json.snap.results[0].score, 10, 'балл не больше максимума');
  assert.equal(res.json.snap.results[0].detail.length, 500);
  const cab = (await call({ op: 's.cab', tok: a.token })).json;
  const sessions = summs(cab.asgs[0].D, cab.asgs[0].snap);
  assert.equal(sessions.length, 1); assert.equal(sessions[0].acc, 100); assert.equal(sessions[0].kind, 'html');
  assert.equal((await call({ op: 's.save', tok: a.token, aid, snap: { upd: 1, p: [null, null, null] } })).status, 400, 'html-задание не принимает словесный прогресс');
  assert.equal((await call({ op: 't.libDel', id: item.id }, ck)).status, 409, 'используемый элемент удалить нельзя');
  await call({ op: 't.delAsg', sid: a.id, aid }, ck);
  assert.equal((await call({ op: 't.libDel', id: item.id }, ck)).status, 200);
});

test('ручной балл за HTML-упражнение учитывается в статистике', () => {
  const D = { aid: 'a1', kind: 'html', title: 'T', date: '2026-11-28', review: { h: { score: 8, max: 10, at: 5 } } };
  const r = summs(D, { results: [{ at: 1, score: 0, max: 0 }] });
  assert.equal(r.length, 1); assert.equal(r[0].acc, 80);
});

test('маршрут, вопросы и ответы', async () => {
  const { call, ck, a } = await twoStudents();
  const u = (await call({ op: 't.updateStudent', sid: a.id, patch: { roadmap: [{ title: 'Present Simple', status: 'done' }, { title: 'Past Simple', status: 'now', note: 'n' }, { title: 'Conditionals', status: 'weird' }, { title: '' }] } }, ck)).json.s;
  assert.deepEqual(u.roadmap.map(x => x.status), ['done', 'now', 'next'], 'пустые темы отброшены, статус приведён');
  assert.equal((await call({ op: 's.cab', tok: a.token })).json.roadmap.length, 3);
  assert.equal((await call({ op: 's.ask', tok: a.token, text: '   ' })).status, 400);
  const q = (await call({ op: 's.ask', tok: a.token, text: 'Why “went”?', ctx: 'Practice 2 · Fill the gap' })).json.q;
  let cab = (await call({ op: 's.cab', tok: a.token })).json;
  assert.equal(cab.questions[0].answer, null);
  assert.equal((await call({ op: 't.load' }, ck)).json.students[a.id].questions.length, 1);
  await call({ op: 't.answer', sid: a.id, qid: q.id, text: 'Because it is irregular.' }, ck);
  cab = (await call({ op: 's.cab', tok: a.token })).json;
  assert.equal(cab.questions[0].answer.text, 'Because it is irregular.');
  const many = setup(); const c2 = await many.login(); const s2 = (await many.call({ op: 't.addStudent', name: 'Z' }, c2)).json.s;
  let last; for (let i = 0; i < 22; i++) last = await many.call({ op: 's.ask', tok: s2.token, text: 'q' + i });
  assert.equal(last.status, 429, 'не больше 20 вопросов в сутки');
});

test('библиотека: проверки домена', () => {
  assert.throws(() => cleanLibItem({ kind: 'words', title: '', words: WORDS }));
  assert.throws(() => cleanLibItem({ kind: 'html', title: 'x', html: '<p>' + 'я'.repeat(200000) + '</p>' }), /слишком большой/);
  assert.ok(htmlWarnings('<html><script>localStorage.x=1; fetch("/a")</script><script src="https://evil.example/x.js"></script></html>').length >= 3);
  assert.equal(htmlWarnings('<script>WT.report({score:1,max:2})</script>').length, 0);
  assert.equal(derive([{ aid: 'a', D: { kind: 'html' } }, { aid: 'b', D: { toDict: false, words: WORDS } }]).length, 0);
  assert.equal(cleanEntries([{ w: 'a', t: 'b', tag: 't'.repeat(99) }], 'student')[0].tag.length, 40);
  assert.equal(mergeDict([], [{ w: 'X', t: '1' }], [{ w: 'x', t: '2' }]).length, 1);
  assert.equal(cleanRoadmap([{ title: 't', date: 'bad' }])[0].date, '');
});

test('интерактивный маршрут: назначение, билет, защита', async () => {
  const { call, ck, a, b, store } = await twoStudents();
  const road = (await call({ op: 't.libSave', item: { kind: 'html', usage: 'roadmap', title: 'Roadmap B1', html: '<html><body><script>WT.onPath(function(t){})</script></body></html>' } }, ck)).json.item;
  assert.equal(road.usage, 'roadmap');
  assert.equal((await call({ op: 't.assignLib', libId: road.id, sids: [a.id] }, ck)).status, 400, 'маршрут не назначается как задание');
  assert.equal((await call({ op: 's.pageTicket', tok: a.token, path: true })).status, 404, 'пока маршрут не назначен');
  assert.equal((await call({ op: 't.assignRoadmap', libId: road.id, sids: [a.id] }, ck)).status, 200);
  assert.equal((await call({ op: 's.cab', tok: a.token })).json.roadmapHtml, true);
  assert.equal((await call({ op: 's.cab', tok: b.token })).json.roadmapHtml, false);
  const t = (await call({ op: 's.pageTicket', tok: a.token, path: true })).json.t;
  const page = await servePage({ store, t });
  assert.equal(page.status, 200); assert.match(page.body, /onPath/); assert.match(page.body, /type:'select'/);
  assert.equal((await call({ op: 's.pageTicket', tok: b.token, path: true })).status, 404, 'у другого ученика маршрута нет');
  assert.equal((await call({ op: 't.libDel', id: road.id }, ck)).status, 409, 'назначенный маршрут удалить нельзя');
  await call({ op: 't.assignRoadmap', libId: '', sids: [a.id] }, ck);
  assert.equal((await call({ op: 't.libDel', id: road.id }, ck)).status, 200);
  assert.ok(htmlWarnings('<html></html>', 'roadmap')[0].includes('WT.onPath'));
});
