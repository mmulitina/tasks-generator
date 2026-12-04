// Сквозная проверка новых функций: библиотека, роли заданий, словарь, маршрут, HTML-упражнение, вопросы.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { createServer } from '../scripts/dev.js';

const srv = createServer();
await new Promise(r => srv.listen(0, r));
const base = 'http://localhost:' + srv.address().port;
const browser = await chromium.launch();
const errors = [];
const watch = p => { p.on('pageerror', e => errors.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/dictionaryapi|ERR_|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text() + ' @ [' + cur + '] ' + (m.location().url || p.url()) + ' page=' + p.url()); }); };
let cur = ''; const step = n => { cur = n; console.log('•', n); };
const shot = async (p, n) => { if (process.env.SHOTS) await p.waitForTimeout(600); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png', fullPage: true }); };
let failed = false;
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) failed = true; };

fs.writeFileSync('/tmp/ex-past.html', '<!DOCTYPE html><html><head><title>Past simple</title></head><body style="font-family:sans-serif"><h2>Past simple quiz</h2><button id="fin" onclick="WT.report({score:7,max:10,detail:\'quiz\'})">Finish quiz</button></body></html>');
try {
  const t = await (await browser.newContext()).newPage(); watch(t); globalThis.__t = t;
  await t.goto(base + '/teacher');
  await t.fill('#pw', 'dev-password'); await t.click('text=Войти');
  await t.waitForSelector('#nn');
  await t.fill('#nn', 'Mila'); await t.click('text=Добавить ученика'); await t.waitForSelector('#pname');

  step('библиотека: набор слов');
  await t.click('text=← Все ученики'); await t.click('.top2 >> text=Библиотека');
  await t.click('text=+ Набор слов');
  await t.fill('#lt', 'Travel'); await t.fill('#ltopic', 'Travel'); await t.fill('#ltags', 'B1, trip');
  await t.fill('#lw', 'apple - яблоко | I eat an apple.\nluggage - багаж | My luggage is heavy.\nticket - билет | I lost my ticket.\njourney - путешествие | The journey was long.');
  await t.click('text=Сохранить'); await t.waitForSelector('text=Набор слов · 4');
  step('библиотека: HTML-упражнение');
  await t.click('text=+ HTML-упражнение');
  await t.fill('#lt', 'Past simple quiz'); await t.fill('#ltopic', 'Grammar');
  await t.setInputFiles('#lfile', '/tmp/ex-past.html');
  await t.waitForSelector('text=вызов WT.report найден');
  await t.click('text=Сохранить'); await t.waitForSelector('text=HTML-упражнение ·');
  await shot(t, 'teacher-library');
  step('предпросмотр HTML');
  await t.click('.lcard:has-text("Past simple quiz") >> text=Предпросмотр');
  await t.frameLocator('#pv iframe').locator('#fin').waitFor();
  check(true, 'HTML-упражнение открывается в изолированном iframe');
  await t.click('#pv >> text=Закрыть');

  step('урок: классная и домашняя работа из библиотеки');
  await t.click('text=← Все ученики'); await t.click('.scd >> text=Mila');
  await t.click('.tabs >> text=Уроки'); await t.click('text=+ Новый урок');
  await t.fill('#ltitle', 'Lesson 1'); await t.selectOption('#lstatus', 'held'); await t.check('#lpub');
  await t.click('text=Сохранить'); await t.waitForSelector('text=Классная работа');
  await t.selectOption('#libsel', { label: 'Travel (набор слов)' }); await t.click('text=В домашнюю работу');
  await t.waitForSelector('.hint:has-text("слова")');
  await t.selectOption('#libsel', { label: 'Past simple quiz (HTML)' }); await t.click('text=В классную работу');
  await t.waitForSelector('.hint:has-text("HTML")');
  check(true, 'задания привязаны к уроку по ролям');

  step('маршрут');
  await t.click('.tabs >> text=Маршрут');
  await t.click('text=+ Добавить тему'); await t.click('text=+ Добавить тему');
  await t.fill('#rdrows .road >> nth=0 >> [data-p=title]', 'Present Simple'); await t.selectOption('#rdrows .road >> nth=0 >> [data-p=status]', 'done');
  await t.fill('#rdrows .road >> nth=1 >> [data-p=title]', 'Past Simple'); await t.selectOption('#rdrows .road >> nth=1 >> [data-p=status]', 'now');
  await t.click('text=Маршрут обучения >> xpath=ancestor::section >> text=Сохранить');

  step('ученик');
  const data = await t.evaluate(async () => (await fetch('/api/rpc', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-WT': '1' }, body: JSON.stringify({ op: 't.load' }) })).json());
  const link = base + '/s/' + Object.values(data.students)[0].token;
  const s = await (await browser.newContext()).newPage(); watch(s); globalThis.__s = s;
  await s.goto(link); await s.waitForSelector('text=Hello, Mila!');
  await s.click('.tabs >> text=Dictionary');
  await s.waitForSelector('.dcard');
  check(await s.locator('.dcard').count() === 4, 'словарь: 4 слова из домашней работы');
  check(await s.locator('.dcard:has-text("Travel")').count() === 4, 'у слов есть тег темы');
  await s.click('text=+ Add word');
  await s.fill('#dw', 'suitcase'); await s.fill('#dtr', 'чемодан'); await s.fill('#dex', 'My suitcase is blue.'); await s.fill('#dtag', 'Travel');
  await s.click('.dform >> text=Save');
  await s.waitForSelector('.dcard:has-text("suitcase")');
  check(await s.locator('.dcard').count() === 5, 'ученик добавил своё слово');
  await s.fill('#dq', 'suit'); check(await s.locator('.dcard').count() === 1, 'поиск по словарю');
  await shot(s, 'student-dictionary');
  await s.click('.tabs >> text=My path');
  await s.waitForSelector('.pt');
  check(await s.locator('.pt').count() === 2 && await s.locator('.pt.done').count() === 1, 'маршрут: пройдено и текущая тема');
  await shot(s, 'student-path');
  await s.click('.tabs >> text=Lessons');
  check(await s.locator('text=Classwork').count() > 0 && await s.locator('text=Homework').count() > 0, 'урок показывает классную и домашнюю работу');
  await s.click('.tabs >> text=Assignments');
  await shot(s, 'student-assignments');

  step('HTML-упражнение у ученика');
  await s.click('.sc:has-text("Past simple quiz") >> text=Open');
  await s.frameLocator('#hf').locator('#fin').click();
  await s.waitForSelector('text=7 / 10');
  check(true, 'результат упражнения сохранён');

  step('вопрос преподавателю');
  await s.click('#askfab'); await s.fill('#asktxt', 'Why do we use “went”?'); await s.click('.mbox >> text=Send');
  await s.waitForSelector('.toast:has-text("Sent")');
  await s.click('text=← All assignments'); await s.click('.tabs >> text=Questions');
  check(await s.locator('text=waiting for a reply').count() === 1 && await s.locator('text=Past simple quiz').count() > 0, 'вопрос виден ученику вместе с контекстом');

  step('преподаватель: статистика, вопрос, оценка');
  await t.reload(); await t.waitForSelector('#nn');
  await t.click('.scd >> text=Mila');
  check(await t.locator('.kp div:has-text("практик завершено") b').innerText().then(x => x === '1'), 'результат HTML-упражнения попал в статистику');
  await t.click('.tabs >> text=Вопросы');
  await t.fill('textarea[id^="ans_"]', 'Because it is the past of go.'); await t.click('text=Ответить');
  await t.waitForSelector('text=отвечено');
  await t.click('.tabs >> text=Словарь');
  check(await t.locator('table tr').count() >= 6, 'словарь ученика виден преподавателю');
  await t.click('.tabs >> text=Задания'); await t.click('.section:has-text("Past simple quiz") >> text=Проверить').catch(async () => { await t.click('text=Проверить >> nth=-1'); });
  await t.fill('#hs', '8'); await t.fill('#hm', '10'); await t.waitForTimeout(900);
  await shot(t, 'teacher-html-review');
  await s.click('.tabs >> text=Questions'); await s.reload(); await s.click('.tabs >> text=Questions');
  await s.waitForSelector('text=Because it is the past of go.');
  check(true, 'ответ преподавателя пришёл ученику');
} catch (e) { console.error('СБОЙ СЦЕНАРИЯ:', e.message.split('\n').slice(0, 3).join(' | ')); for (const [n, p] of Object.entries({ t: globalThis.__t, s: globalThis.__s })) if (p) console.error(n, p.url(), '\n', (await p.locator('main, #app').first().innerText().catch(() => '')).slice(0, 500)); failed = true; }
check(errors.length === 0, 'нет ошибок JavaScript и CSP в консоли' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
await browser.close(); srv.close();
process.exit(failed ? 1 : 0);
