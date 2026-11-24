import test from 'node:test';
import assert from 'node:assert/strict';
import { makeQueue, weakSet } from '../public/js/domain/planner.js';
import { pst, summs } from '../public/js/domain/stats.js';
import { recDate, addDays, dayDiff } from '../public/js/domain/schedule.js';
import { cleanValues, cleanSchema } from '../public/js/domain/forms.js';
import { byId, hasGap, hasSentence } from '../public/js/domain/tasks.js';

const W = [
  { w: 'apple', t: 'яблоко', e: 'I eat an apple every day.' }, { w: 'borrow', t: 'одалживать', e: 'Can I borrow your pen?' },
  { w: 'journey', t: 'путешествие', e: '' }, { w: 'to', t: 'к', e: '' }, { w: 'cat', t: 'кот', e: 'My cat is sleeping now.' }, { w: 'dog', t: 'собака', e: '' }, { w: 'sun', t: 'солнце', e: '' }];
const seeded = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

test('планировщик: слова охвачены, учитываются требования типов', () => {
  const q = makeQueue({ k: 1, words: W, types: ['ty', 'sc', 'ga', 'rc', 'df'], level: 'mid', rand: seeded() });
  assert.ok(q.length > 0);
  q.filter(x => x.t === 'ga').forEach(x => assert.ok(hasGap(W[x.i]), 'пропуск только у слов с примером'));
  q.filter(x => x.t === 'sc').forEach(x => assert.match(W[x.i].w, /^[A-Za-z]{3,}$/));
  const words = new Set(q.filter(x => x.i !== undefined && !byId[x.t].manual).map(x => x.i));
  assert.ok(words.size >= 5, 'в практику попадает большинство слов');
});

test('планировщик: слабые слова получают больше заданий, письменные только на этапе 3', () => {
  const weak = new Set([2]);
  const q = makeQueue({ k: 0, words: W, types: ['ch', 'rc', 'ty', 'ms'], weak, rand: seeded() });
  assert.ok(q.filter(x => x.i === 2).length >= 2, 'слабое слово повторяется дважды');
  assert.ok(!q.some(x => x.t === 'ms'), 'письменных заданий нет на этапе «Узнавание»');
  const q3 = makeQueue({ k: 2, words: W, types: ['ty', 'ms', 'st'], custom: ['Describe your day'], level: 'hard', rand: seeded() });
  assert.ok(q3.some(x => x.t === 'ms') && q3.some(x => x.t === 'st') && q3.some(x => x.t === 'cu'));
  assert.equal(q3.find(x => x.t === 'st').g.length, 5, 'на сложном уровне история из 5 слов');
});

test('планировщик: если подходящих типов нет, берётся всё выбранное', () => {
  const q = makeQueue({ k: 0, words: W, types: ['sc'], rand: seeded() });
  assert.ok(q.length > 0 && q.every(x => x.t === 'sc'));
});

test('weakSet: ошибки прошлых практик и история', () => {
  const D = { words: W }, A = { p: [{ log: [{ i: 0, t: 'ch', ok: true, ms: 1, qx: 0 }, { i: 1, t: 'ch', ok: false, ms: 1, qx: 1 }], q: [] }, null, null] };
  const s = weakSet(D, A, 1, { x: { ws: { journey: [0, 2] } } });
  assert.deepEqual([...s].sort(), [1, 2]);
});

test('статистика: проверка преподавателя меняет результат', () => {
  const D = { aid: 'a1', words: W, review: { a: { '0:1': 1 }, m: { '0:2': { k: 'half', n: '' } } } };
  const A = { p: [{ fin: 5, t: 1, man: { 2: 'My sentence' }, q: [{ t: 'ty', i: 0, st: 'ok' }, { t: 'ty', i: 1, st: 'bad' }, { t: 'ms', i: 0, st: 'man' }],
    log: [{ qx: 0, i: 0, t: 'ty', ok: true, ms: 1000 }, { qx: 1, i: 1, t: 'ty', ok: false, given: 'borow', ms: 2000, near: true }] }, null, null] };
  const st = pst(D, A, 0);
  assert.equal(st.acc, 100, 'ответ засчитан преподавателем');
  assert.equal(st.score, 50, 'частично верно = 50%');
  assert.equal(st.man[0].a, 'My sentence');
  assert.equal(summs(D, A)[0].key, 'a1:0');
  assert.equal(pst(D, A, 1), null);
});

test('даты повторений', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(dayDiff('2026-11-23', '2026-11-26'), 3);
  assert.equal(recDate({ date: '2026-11-23', plan: [1, 3, 7] }, 2), '2026-11-30');
});

test('формы: приведение значений к типам', () => {
  const sc = cleanSchema([{ key: 'n', label: 'n', type: 'number' }, { key: 't', label: 't', type: 'tags' }, { key: 's', label: 's', type: 'scale' }, { key: 'c', label: 'c', type: 'checkbox' }, { key: 'd', label: 'd', type: 'date' }]);
  const v = cleanValues(sc, { n: 'abc', t: 'a, b ,,c', s: 9, c: 'yes', d: '2026-13-99', zzz: 1 });
  assert.equal(v.n, ''); assert.deepEqual(v.t, ['a', 'b', 'c']); assert.equal(v.s, 5); assert.equal(v.c, false); assert.equal(v.d, ''); assert.ok(!('zzz' in v));
  assert.ok(hasSentence(W[0]) && !hasSentence(W[2]));
});
