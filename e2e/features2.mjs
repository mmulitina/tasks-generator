// Сквозная проверка: урок из skill (WT.report), интерактивный маршрут, выделение слов с подсказкой перевода, карточки словаря.
import { chromium } from 'playwright';
import { createServer } from '../scripts/dev.js';

const srv = createServer();
await new Promise(r => srv.listen(0, r));
const base = 'http://localhost:' + srv.address().port;
const browser = await chromium.launch();
const errors = [];
const watch = p => { p.on('pageerror', e => errors.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/dictionaryapi|mymemory|ERR_|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); }); };
const step = n => console.log('•', n);
const shot = async (p, n) => { if (process.env.SHOTS) await p.waitForTimeout(600); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png', fullPage: true }); };
let failed = false;
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) failed = true; };
const EX = new URL('../examples/', import.meta.url).pathname;

try {
  const t = await (await browser.newContext()).newPage(); watch(t); globalThis.__t = t;
  await t.goto(base + '/teacher');
  await t.fill('#pw', 'dev-password'); await t.click('text=Войти'); await t.waitForSelector('#nn');
  await t.fill('#nn', 'Nika'); await t.click('text=Добавить ученика'); await t.waitForSelector('#pname');

  step('библиотека: урок из skill');
  await t.click('text=← Все ученики'); await t.click('.top2 >> text=Библиотека'); await t.click('text=+ HTML-упражнение');
  await t.setInputFiles('#lfile', EX + 'present-perfect-b1.html');
  await t.waitForSelector('text=вызов WT.report найден');
  check(await t.inputValue('#lt') === 'Present perfect vs past simple (B1)', 'название подставилось из <title>');
  check(await t.inputValue('#ltopic') === 'Present perfect' && (await t.inputValue('#ltags')).includes('B1'), 'тема и теги подставились из meta wt:*');
  await t.click('text=Сохранить'); await t.waitForSelector('.lcard:has-text("Present perfect vs past simple")');

  step('библиотека: интерактивный маршрут');
  await t.click('text=+ HTML-упражнение'); await t.selectOption('#lusage', 'roadmap');
  await t.setInputFiles('#lfile', EX + 'roadmap-b1.html');
  await t.waitForSelector('text=Проверка пройдена');
  await t.click('text=Сохранить'); await t.waitForSelector('text=Интерактивный маршрут ·');
  check(await t.locator('.lcard:has-text("Learning path B1") >> text=Назначить маршрутом').count() === 1, 'у маршрута своя кнопка назначения');

  step('назначить урок ученику (классная работа)');
  await t.click('.lcard:has-text("Present perfect vs past simple") >> text=Назначить');
  await t.check('[data-sid]'); await t.selectOption('#arole', 'class'); await t.click('.acts >> text=Назначить');
  await t.waitForSelector('.lcard');

  step('маршрут ученика');
  await t.click('text=← Все ученики'); await t.click('.scd >> text=Nika'); await t.click('.tabs >> text=Маршрут');
  await t.click('text=+ Добавить тему'); await t.click('text=+ Добавить тему'); await t.click('text=+ Добавить тему');
  const rows = t.locator('#rdrows .road');
  await rows.nth(0).locator('[data-p=title]').fill('Present Simple'); await rows.nth(0).locator('[data-p=status]').selectOption('done');
  await rows.nth(1).locator('[data-p=title]').fill('Past Simple'); await rows.nth(1).locator('[data-p=status]').selectOption('now');
  await rows.nth(2).locator('[data-p=title]').fill('Present Perfect'); await rows.nth(2).locator('[data-p=status]').selectOption('next');
  await t.click('section:has-text("Маршрут обучения (список тем)") >> text=Сохранить');
  await t.selectOption('#rdlib', { label: 'Learning path B1' }); await t.click('text=Сохранить выбор');
  await t.waitForSelector('text=Предпросмотр');

  const data = await t.evaluate(async () => (await fetch('/api/rpc', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-WT': '1' }, body: JSON.stringify({ op: 't.load' }) })).json());
  const link = base + '/s/' + Object.values(data.students)[0].token;
  const sctx = await browser.newContext();
  await sctx.route('https://api.mymemory.translated.net/**', r => r.fulfill({ json: { responseStatus: 200, responseData: { translatedText: 'настоящее' }, matches: [{ translation: 'настоящее' }, { translation: 'подарок' }] } }));
  await sctx.route('https://api.dictionaryapi.dev/**', r => r.fulfill({ json: [{ phonetic: '/ˈprez.ənt/', phonetics: [], meanings: [{ partOfSpeech: 'adjective', definitions: [{ definition: 'happening now', example: 'The present situation is difficult.' }] }] }] }));
  const s = await sctx.newPage(); watch(s); globalThis.__s = s;
  await s.goto(link); await s.waitForSelector('text=Hello, Nika!');

  step('урок из skill: прохождение и автоотправка результата');
  await s.click('.sc:has-text("Present perfect vs past simple") >> text=Open');
  const f = s.frameLocator('#hf');
  await f.locator('nav button[data-t=practice]').click();
  for (let i = 0; i < 4; i++) await f.locator('#mc .card').nth(i).locator('.opt').first().click();
  for (let i = 0; i < 3; i++) { await f.locator('#tr .card').nth(i).locator('input').fill('saw'); await f.locator('#tr .card').nth(i).locator('input').press('Enter'); }
  for (let i = 0; i < 3; i++) await f.locator('#wc .card').nth(i).locator('.opt').first().click();
  for (let i = 0; i < 2; i++) {
    const c = f.locator('#un .card').nth(i);
    while (await c.locator('.pool .tile').count()) await c.locator('.pool .tile').first().click();
    await c.locator('.btn').first().click();
  }
  await f.locator('#sendmsg').filter({ hasText: 'Result sent' }).waitFor();
  await s.waitForSelector('#hres >> text=/ 12');
  check(true, 'результат урока (из 12 заданий) автоматически отправлен на платформу');

  step('интерактивный маршрут');
  await s.click('text=← All assignments'); await s.click('.tabs >> text=My path');
  const pf = s.frameLocator('#pf');
  await pf.locator('.st').first().waitFor();
  check(await pf.locator('.st').count() === 3 && await pf.locator('.st.done').count() === 1, 'карта получила темы ученика и статусы (WT.onPath)');
  await shot(s, 'student-roadmap-map');

  step('выделение слова на странице → в словарь с подсказкой перевода');
  await s.click('text=Topics list');
  await s.evaluate(() => { const el = document.querySelector('.pt b'); const r = document.createRange(); r.selectNodeContents(el); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); });
  await s.waitForSelector('.selbtn'); await s.click('.selbtn');
  await s.waitForSelector('#addm');
  await s.waitForFunction(() => document.querySelector('#atr').value === 'настоящее');
  check(true, 'перевод подсказан по API и подставлен в поле');
  check(await s.locator('#alts .chip2').count() >= 2, 'показаны варианты перевода');
  await shot(s, 'student-add-word');
  await s.click('#asave'); await s.waitForSelector('.toast:has-text("Added")');

  step('выделение слова внутри HTML-урока');
  await s.click('.tabs >> text=Assignments'); await s.click('.sc:has-text("Present perfect vs past simple") >> text=Open');
  await f.locator('.card li b').first().evaluate(el => { const r = document.createRange(); r.selectNodeContents(el); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); });
  await s.waitForSelector('.selbtn'); await s.click('.selbtn'); await s.waitForSelector('#addm');
  check((await s.inputValue('#aw')).toLowerCase().includes('have visited'), 'слово из HTML-урока попало в форму');
  await s.fill('#atr', 'посещал'); await s.click('#asave'); await s.waitForSelector('.toast:has-text("Added")');

  step('словарь карточками');
  await s.click('.tabs >> text=Assignments').catch(() => {}); await s.goto(link); await s.click('.tabs >> text=Dictionary');
  await s.waitForSelector('.dcard');
  check(await s.locator('.dcard').count() === 2, 'в словаре две карточки, добавленные выделением');
  check(await s.locator('.dcard .snd').count() === 2 && await s.locator('.dcard .dtr').count() === 2, 'у карточек есть озвучка и перевод');
  await s.click('text=Study mode'); check(await s.locator('.dgrid.study').count() === 1, 'режим «Study mode» включается');
  await shot(s, 'student-dict-cards');

  step('статистика у преподавателя');
  await t.reload(); await t.waitForSelector('#nn'); await t.click('.scd >> text=Nika');
  check(await t.locator('.kp div:has-text("практик завершено") b').innerText() === '1', 'результат урока попал в статистику ученика');
} catch (e) { console.error('СБОЙ СЦЕНАРИЯ:', e.message.split('\n').slice(0, 3).join(' | ')); for (const [n, p] of Object.entries({ t: globalThis.__t, s: globalThis.__s })) if (p) console.error(n, p.url(), '\n', (await p.locator('main, #app').first().innerText().catch(() => '')).slice(0, 500)); failed = true; }
check(errors.length === 0, 'нет ошибок JavaScript и CSP в консоли' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
await browser.close(); srv.close();
process.exit(failed ? 1 : 0);
