// Сквозная проверка в настоящем браузере (Playwright): npm run e2e
// Запускает локальный сервер с данными в памяти и проходит основной сценарий преподавателя и ученика.
import { chromium } from 'playwright';
import { createServer } from '../scripts/dev.js';

const srv = createServer();
await new Promise(r => srv.listen(0, r));
const base = 'http://localhost:' + srv.address().port;
const browser = await chromium.launch();
const errors = [];
const watch = p => { p.on('pageerror', e => errors.push('pageerror: ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/dictionaryapi|ERR_|Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); }); };
const step = n => console.log('•', n);
const shot = async (p, n) => { if (process.env.SHOTS) await p.waitForTimeout(600); if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png', fullPage: true }); };
let failed = false;
const check = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) failed = true; };

try {
  const t = await (await browser.newContext()).newPage(); watch(t); globalThis.__t = t;
  await t.goto(base + '/teacher');
  step('вход');
  await t.fill('#pw', 'wrong'); await t.click('text=Войти');
  await t.waitForSelector('#msg:has-text("Неверный пароль")');
  await t.fill('#pw', 'dev-password'); await t.click('text=Войти');
  await t.waitForSelector('#nn');
  step('добавить ученика');
  await t.fill('#nn', 'Anna'); await t.click('text=Добавить ученика');
  await t.waitForSelector('#pname');
  await t.fill('#f_goal', 'IELTS 7.0'); await t.click('text=Сохранить');
  step('абонемент');
  await t.click('.tabs >> text=Абонемент');
  await t.fill('#ps', '8'); await t.click('text=Оформить абонемент');
  await t.waitForSelector('text=занятий осталось');
  step('урок с отчётом и публикацией');
  await t.click('.tabs >> text=Уроки'); await t.click('text=+ Новый урок');
  await t.fill('#ltitle', 'Travel'); await t.selectOption('#lstatus', 'held'); await t.check('#lpub');
  await t.fill('#f_covered', 'Airports and tickets'); await t.fill('#f_private', 'secret teacher note');
  await t.click('text=Сохранить');
  await t.waitForSelector('text=Рефлексия ученика');
  await t.click('.tabs >> text=Абонемент');
  check(await t.locator('.big').innerText().then(x => x.startsWith('7')), 'занятие списалось из абонемента (осталось 7)');
  await shot(t, 'teacher-lesson');
  step('новое задание');
  await t.click('.tabs >> text=Новое задание');
  await t.selectOption('#lsel', { index: 1 });
  await t.fill('#ws', 'apple - яблоко | I eat an apple every day.\nborrow - одалживать | Can I borrow your pen?\njourney - путешествие | The journey was long.\nluggage - багаж | My luggage is heavy.\nticket - билет | I lost my ticket.\nairport - аэропорт | We met at the airport.');
  await t.fill('#cu', 'Describe your last trip');
  await t.fill('#exs .ex input >> nth=1', 'example.com/lesson');
  await t.click('text=Создать задание и получить ссылку');
  await t.waitForSelector('#msg b');
  const asgLink = (await t.locator('#msg b').innerText()).replace(location => location, '').replace(/^https?:\/\/[^/]+/, base);
  await t.click('.tabs >> text=Обзор').catch(() => {});
  await t.click('.top2 >> text=Ссылка ученика').catch(() => {});

  step('ученик открывает ссылку');
  const stuLink = asgLink.replace(/\/a\/.*$/, '');
  const s = await (await browser.newContext()).newPage(); watch(s); globalThis.__s = s;
  await s.goto(stuLink);
  await s.waitForSelector('text=Hello, Anna!');
  check(await s.locator('text=Lessons left: 7').count() > 0, 'ученик видит остаток абонемента');
  await s.click('.tabs >> text=Lessons');
  await s.waitForSelector('text=Airports and tickets');
  check(await s.locator('text=secret teacher note').count() === 0, 'личные заметки преподавателя скрыты');
  step('рефлексия');
  await s.click('.scale label >> nth=3');
  await s.fill('textarea >> nth=0', 'I learned travel words');
  await s.click('text=Send reflection');
  await s.waitForSelector('text=Reflection saved');
  await s.click('.tabs >> text=Assignments');
  await s.click('text=Open');
  await s.waitForSelector('text=Recognise');
  step('практика 1');
  s.on('dialog', d => d.accept());
  await s.click('.sc >> nth=0 >> button:has-text("Start")');
  await s.waitForSelector('text=tasks done');
  await shot(s, 'student-practice-list');
  let guard = 0;
  while (await s.locator('.gr .btn:has-text("Start"), .gr .btn:has-text("Continue")').count() && guard++ < 40) {
    const group = s.locator('.gr:has(.btn:has-text("Start")), .gr:has(.btn:has-text("Continue"))').first();
    const name = await group.locator('b').first().innerText();
    await group.locator('.btn').first().click();
    let inner = 0;
    while (await s.locator('.top .back:has-text("All tasks")').count() && inner++ < 20) {
      if (await s.locator('.opt[data-o]').count()) { await s.locator('.opt[data-o]').first().click(); }
      else if (await s.locator('#an').count()) { await s.fill('#an', 'apple'); await s.click('#ck'); }
      else if (await s.locator('#bk .tile').count()) { await s.locator('#bk .tile').first().click(); await s.click('#ck'); }
      else if (await s.locator('.mp').count()) {
        const dict = { apple: 'яблоко', borrow: 'одалживать', journey: 'путешествие', luggage: 'багаж', ticket: 'билет', airport: 'аэропорт' };
        for (const w of Object.keys(dict)) {
          const l = s.locator(`[data-l]:not([disabled]):text-is("${w}")`);
          if (await l.count()) { await l.click(); await s.locator(`[data-r]:not([disabled]):text-is("${dict[w]}")`).click(); }
        }
      } else if (await s.locator('#mt').count()) { await s.fill('#mt', 'My text answer'); await s.click('#mn'); continue; }
      if (await s.locator('#nx:visible').count()) await s.click('#nx'); else if (await s.locator('#ck:visible').count()) await s.click('#ck');
      if (await s.locator('#nx:visible').count()) await s.click('#nx');
    }
    if (!(await s.locator('.top .back:has-text("All practices")').count())) { /* остаёмся в списке */ }
  }
  await s.waitForSelector('text=Finish practice', { timeout: 5000 }).catch(() => {});
  await s.click('text=Finish practice');
  await s.waitForSelector('.ring');
  check(await s.locator('.ring span').innerText().then(x => /%$/.test(x)), 'практика 1 завершена, показан результат');
  await s.waitForSelector('#sv:has-text("Saved")', { timeout: 5000 }).catch(() => {});

  step('преподаватель видит результат и проверяет');
  await t.reload();
  await t.waitForSelector('#nn');
  await t.click('.scd >> text=Anna');
  await t.click('.tabs >> text=Задания');
  await t.waitForSelector('text=проверить', { state: 'attached' }).catch(() => {});
  await t.click('text=Проверить');
  await t.waitForSelector('text=Практика 1');
  const mk = t.locator('.mk button:has-text("Верно")').first();
  if (await mk.count()) await mk.click();
  await t.fill('textarea >> nth=-1', 'Great job, Anna!');
  await t.waitForTimeout(900);

  step('ученик видит проверку');
  await s.reload();
  await s.waitForSelector('text=Recognise');
  await s.click('.tabs >> text=← All assignments').catch(() => {});
  await s.goto(stuLink);
  await s.click('.tabs >> text=My progress');
  await s.waitForSelector('text=Great job, Anna!');
  await shot(s, 'student-progress');
  check(true, 'комментарий преподавателя виден ученику');
  step('печатный отчёт');
  await t.click('text=Отчёт (PDF)').catch(async () => { await t.click('.tabs >> text=Задания'); await t.click('text=Отчёт (PDF)'); });
  await t.waitForSelector('#rep');
  await shot(t, 'teacher-report');
  check(await t.locator('#rep').innerText().then(x => x.includes('Anna')), 'отчёт построен');
  step('настройки');
  await t.click('text=Все ученики').catch(() => {});
  await t.click('text=Настройки');
  await t.waitForSelector('#sc_fields');
  check(await t.locator('#sc_report .sdef').count() >= 6, 'схемы форм доступны для правки');
  step('неверная ссылка');
  const bad = await (await browser.newContext()).newPage(); watch(bad);
  await bad.goto(base + '/s/' + 'x'.repeat(24));
  await bad.waitForSelector('text=This link is not valid');
  check(true, 'неверная ссылка показывает понятное сообщение');
} catch (e) { console.error('СБОЙ СЦЕНАРИЯ:', e.message.split('\n').slice(0,3).join(' | ')); for (const [n,p] of Object.entries({t:globalThis.__t,s:globalThis.__s})) { if(p) console.error(n,'URL',p.url(),'\n',(await p.locator('main, #app').first().innerText().catch(()=>'')).slice(0,600)); } failed = true; }
check(errors.length === 0, 'нет ошибок JavaScript в консоли' + (errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''));
await browser.close(); srv.close();
process.exit(failed ? 1 : 0);
