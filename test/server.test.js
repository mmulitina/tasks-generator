import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, sampleD, ENV } from './helpers.js';
const ENV_PW = ENV.TEACHER_PASSWORD, ENV_COPY = ENV;
import { seal, open, deriveKey } from '../server/crypto.js';

const AID = 'a0123456789abcdef0123456789abcdef';

test('шифрование: круг, подмена записи и неверный ключ', () => {
  const k = deriveKey('0123456789abcdef-key'), s = seal(k, { a: 1 }, 'stu:x');
  assert.deepEqual(open(k, s, 'stu:x'), { a: 1 });
  assert.throws(() => open(k, s, 'stu:y'));
  assert.throws(() => open(deriveKey('another-key-0123456789'), s, 'stu:x'));
  assert.throws(() => deriveKey('short'));
});

test('в базе нет открытых данных', async () => {
  const { redis, call, login } = setup(), ck = await login();
  const r = await call({ op: 't.addStudent', name: 'Anna Secret' }, ck);
  await call({ op: 't.updateStudent', sid: r.json.s.id, patch: { fields: { goal: 'Moving to Berlin' } } }, ck);
  const dump = JSON.stringify([...redis.kv.entries(), ...redis.sets.entries()].map(([k, v]) => [k, v instanceof Set ? [...v] : v]));
  assert.ok(!dump.includes('Anna'), 'имя не должно лежать открытым текстом');
  assert.ok(!dump.includes('Berlin'));
  assert.ok(!dump.includes(r.json.s.token), 'токен ссылки не хранится открыто');
});

test('вход: пароль, лимит попыток, выход', async () => {
  const { call, login } = setup();
  assert.equal((await call({ op: 't.load' })).status, 401);
  assert.equal((await call({ op: 't.login', password: 'bad' })).status, 401);
  const ck = await login();
  assert.equal((await call({ op: 't.me' }, ck)).status, 200);
  await call({ op: 't.logout' }, ck);
  assert.equal((await call({ op: 't.me' }, ck)).status, 401, 'сессия отозвана');
  const s2 = setup();
  let last;
  for (let i = 0; i < 12; i++) last = await s2.call({ op: 't.login', password: 'x' }, '', { ip: '9.9.9.9' });
  assert.equal(last.status, 429);
});

test('защита от CSRF и чужих запросов', async () => {
  const { call, login } = setup(), ck = await login();
  assert.equal((await call({ op: 't.load' }, ck, { headers: { origin: 'https://evil.test' } })).status, 403);
  const r = await setup().app.handle({ method: 'POST', headers: { 'content-type': 'application/json', host: 'x.test' }, body: { op: 't.me' } });
  assert.equal(r.status, 400, 'без заголовка X-WT запрос отклоняется');
  const g = await setup().app.handle({ method: 'GET', headers: {}, body: {} });
  assert.equal(g.status, 405);
});

test('ссылка ученика: работает, меняется, архив закрывает доступ', async () => {
  const { call, login } = setup(), ck = await login();
  const { s } = (await call({ op: 't.addStudent', name: 'Mia' }, ck)).json;
  assert.equal((await call({ op: 's.cab', tok: s.token })).json.name, 'Mia');
  assert.equal((await call({ op: 's.cab', tok: 'x'.repeat(24) })).status, 404);
  const { token } = (await call({ op: 't.rotateLink', sid: s.id }, ck)).json;
  assert.equal((await call({ op: 's.cab', tok: s.token })).status, 404, 'старая ссылка не работает');
  assert.equal((await call({ op: 's.cab', tok: token })).status, 200);
  await call({ op: 't.updateStudent', sid: s.id, patch: { archived: true } }, ck);
  assert.equal((await call({ op: 's.cab', tok: token })).status, 404);
});

test('ученик не видит и не меняет чужое', async () => {
  const { call, login } = setup(), ck = await login();
  const a = (await call({ op: 't.addStudent', name: 'A' }, ck)).json.s, b = (await call({ op: 't.addStudent', name: 'B' }, ck)).json.s;
  await call({ op: 't.saveAsg', sid: a.id, D: sampleD(AID) }, ck);
  const snap = { upd: 1, p: [null, null, null], known: [], ex: [] };
  assert.equal((await call({ op: 's.save', tok: b.token, aid: AID, snap })).status, 404, 'B не может писать в задание A');
  assert.equal((await call({ op: 's.save', tok: a.token, aid: AID, snap })).status, 200);
  assert.equal((await call({ op: 's.cab', tok: b.token })).json.asgs.length, 0);
  assert.equal((await call({ op: 's.save', tok: a.token, aid: AID, snap: { upd: 0, p: [null, null, null] } })).json.stale, true);
  assert.equal((await call({ op: 't.load' })).status, 401, 'ученик не может вызвать операции преподавателя');
  assert.equal((await call({ op: 's.save', tok: a.token, aid: AID, snap: { upd: 5, p: [1] } })).status, 400);
});

test('урок: списание из абонемента, отчёт и рефлексия', async () => {
  const { call, login } = setup(), ck = await login();
  const s = (await call({ op: 't.addStudent', name: 'Eve' }, ck)).json.s;
  const noPack = await call({ op: 't.saveLesson', sid: s.id, lesson: { date: '2026-11-20', title: 'L0', status: 'held' } }, ck);
  assert.ok(noPack.json.warn, 'без абонемента урок не списывается');
  await call({ op: 't.updateStudent', sid: s.id, patch: { packs: [{ size: 2, start: '2026-11-01', lessons: [] }] } }, ck);
  const l1 = (await call({ op: 't.saveLesson', sid: s.id, lesson: { date: '2026-11-21', title: 'L1', status: 'held', published: true, report: { covered: 'Past simple', private: 'secret note', evil: 'x' } } }, ck)).json;
  assert.equal(l1.packs[0].lessons.length, 1);
  const again = (await call({ op: 't.saveLesson', sid: s.id, lesson: Object.assign({}, l1.lesson, { title: 'L1 renamed' }) }, ck)).json;
  assert.equal(again.packs[0].lessons.length, 1, 'повторное сохранение не списывает дважды');
  await call({ op: 't.saveLesson', sid: s.id, lesson: { date: '2026-11-22', title: 'L2', status: 'held' } }, ck);
  const over = (await call({ op: 't.saveLesson', sid: s.id, lesson: { date: '2026-11-23', title: 'L3', status: 'held' } }, ck)).json;
  assert.ok(over.warn, 'сверх размера абонемента не списывается');
  const back = (await call({ op: 't.saveLesson', sid: s.id, lesson: Object.assign({}, l1.lesson, { status: 'planned' }) }, ck)).json;
  assert.equal(back.packs[0].lessons.length, 1, 'возврат в «запланирован» возвращает занятие');

  const cab = (await call({ op: 's.cab', tok: s.token })).json;
  assert.equal(cab.lessons.length, 1, 'ученик видит только опубликованные уроки');
  assert.equal(cab.lessons[0].report.covered, 'Past simple');
  assert.ok(!('private' in cab.lessons[0].report), 'личные заметки скрыты');
  assert.ok(!('evil' in cab.lessons[0].report), 'неизвестные разделы отброшены');
  const unpub = (await call({ op: 's.reflect', tok: s.token, lid: over.lesson.id, answers: { learned: 'x' } })).status;
  assert.equal(unpub, 404, 'рефлексия к неопубликованному уроку невозможна');
  const rf = await call({ op: 's.reflect', tok: s.token, lid: l1.lesson.id, answers: { confidence: 4, learned: 'Past simple', hard: '', question: 'q', hacked: 1 } });
  assert.equal(rf.status, 200);
  assert.equal(rf.json.answers.confidence, 4);
  assert.ok(!('hacked' in rf.json.answers));
  const all = (await call({ op: 't.load' }, ck)).json.students[s.id];
  assert.equal(all.lessons[l1.lesson.id].reflection.answers.learned, 'Past simple');
});

test('настраиваемые поля: схема и безопасные значения', async () => {
  const { call, login } = setup(), ck = await login();
  const sc = (await call({ op: 't.saveSchema', name: 'fields', defs: [
    { key: 'goal', label: 'Goal', type: 'text', studentVisible: true },
    { key: 'site', label: 'Site', type: 'url', studentVisible: true },
    { key: 'lvl', label: 'Level', type: 'select', options: ['A1', 'B1'], studentVisible: false },
    { key: 'BAD KEY', label: 'x', type: 'weird' }] }, ck)).json.defs;
  assert.equal(sc.length, 4);
  assert.equal(sc[3].type, 'text', 'неизвестный тип заменяется');
  assert.match(sc[3].key, /^[a-z][a-z0-9_]*$/);
  const s = (await call({ op: 't.addStudent', name: 'Kai' }, ck)).json.s;
  const u = (await call({ op: 't.updateStudent', sid: s.id, patch: { fields: { goal: 'IELTS', site: 'javascript:alert(1)', lvl: 'Z9', unknown: 'x' } } }, ck)).json.s;
  assert.equal(u.fields.site, '');
  assert.equal(u.fields.lvl, '');
  assert.ok(!('unknown' in u.fields));
  const cab = (await call({ op: 's.cab', tok: s.token })).json;
  assert.deepEqual(cab.profile.values, { goal: 'IELTS', site: '' }, 'ученик видит только отмеченные поля');
  assert.equal((await call({ op: 't.saveSchema', name: 'nope', defs: [] }, ck)).status, 400);
});

test('задания: проверка входных данных', async () => {
  const { call, login } = setup(), ck = await login();
  const s = (await call({ op: 't.addStudent', name: 'Zed' }, ck)).json.s;
  assert.equal((await call({ op: 't.saveAsg', sid: s.id, D: sampleD('bad') }, ck)).status, 400);
  assert.equal((await call({ op: 't.saveAsg', sid: s.id, D: sampleD(AID, { words: [{ w: 'one', t: 'один' }] }) }, ck)).status, 400);
  assert.equal((await call({ op: 't.saveAsg', sid: s.id, D: sampleD(AID, { plan: [5, 3, 7] }) }, ck)).status, 400);
  const ok = (await call({ op: 't.saveAsg', sid: s.id, D: sampleD(AID, { extras: [{ title: 'x', url: 'javascript:alert(1)' }, { title: 'ok', url: 'example.com/a' }], types: ['ch', 'hack'] }) }, ck)).json.D;
  assert.deepEqual(ok.extras, [{ title: 'ok', url: 'https://example.com/a' }]);
  assert.deepEqual(ok.types, ['ch']);
});

test('журнал действий и экспорт', async () => {
  const { call, login } = setup(), ck = await login();
  const s = (await call({ op: 't.addStudent', name: 'Ola' }, ck)).json.s;
  await call({ op: 't.export', sid: s.id }, ck);
  const { entries } = (await call({ op: 't.audit' }, ck)).json;
  assert.ok(entries.some(e => e.op === 't.addStudent') && entries.some(e => e.op === 't.export'));
  assert.ok(!JSON.stringify(entries).includes('Ola'), 'в журнале нет содержимого');
  const ex = (await call({ op: 't.export' }, ck)).json;
  assert.equal(ex.students[s.id].name, 'Ola');
  await call({ op: 't.delStudent', sid: s.id }, ck);
  assert.equal((await call({ op: 's.cab', tok: s.token })).status, 404);
});

test('смена пароля отзывает все сессии', async () => {
  const env = Object.assign({}, (await import('./helpers.js')).ENV);
  const { call, login } = setup(env), ck = await login();
  assert.equal((await call({ op: 't.me' }, ck)).status, 200);
  env.TEACHER_PASSWORD = 'new-password-5678';
  assert.equal((await call({ op: 't.me' }, ck)).status, 401);
});

test('записи старого формата не ломают кабинет, диагностика их видит', async () => {
  const { redis, call, login } = setup(), ck = await login();
  const ok = (await call({ op: 't.addStudent', name: 'Ivy' }, ck)).json.s;
  await redis.set('stu:sLEGACY123456789', JSON.stringify({ id: 'sLEGACY123456789', name: 'Old plain record' }));
  await redis.sadd('students', 'sLEGACY123456789');
  const r = await call({ op: 't.load' }, ck);
  assert.equal(r.status, 200, 'кабинет открывается');
  assert.equal(r.json.unreadable, 1);
  assert.ok(r.json.students[ok.id]);
  const d = (await call({ op: 'sys.check' })).json;
  assert.equal(d.redis, 'ok'); assert.equal(d.records.unreadable, 1); assert.equal(d.env.TEACHER_PASSWORD, true);
  assert.ok(!JSON.stringify(d).includes(ENV_PW), 'диагностика не раскрывает секреты');
});

test('сессия под другим ключом шифрования = нужно войти заново, а не ошибка сервера', async () => {
  const a = setup(), ck = await a.login();
  const b = setup(Object.assign({}, ENV_COPY, { DATA_ENCRYPTION_KEY: 'another-key-0123456789abcdef' }));
  for (const [k, v] of a.redis.kv) b.redis.kv.set(k, v);
  assert.equal((await b.call({ op: 't.load' }, ck)).status, 401);
});

test('PUBLIC_BASE_URL попадает в кабинет, мусорное значение игнорируется', async () => {
  const a = setup(Object.assign({}, ENV, { PUBLIC_BASE_URL: 'https://school.example.com/' })), ck = await a.login();
  assert.equal((await a.call({ op: 't.load' }, ck)).json.baseUrl, 'https://school.example.com');
  const b = setup(Object.assign({}, ENV, { PUBLIC_BASE_URL: 'javascript:alert(1)' })), ck2 = await b.login();
  assert.equal((await b.call({ op: 't.load' }, ck2)).json.baseUrl, '');
});
