// Словарь ученика (вкладка у преподавателя): слова из домашних заданий, свои слова преподавателя и слова ученика.
import { $, esc, toast } from '../core/util.js';
import { act } from '../core/ui.js';
import { speak } from '../core/audio.js';
import { S, stu, call } from './state.js';
import { derive, mergeDict } from '../domain/dictionary.js';
import { fd } from '../domain/schedule.js';

const SRC = { hw: 'из задания', teacher: 'преподаватель', student: 'ученик' };
export function merged(s) {
  const titles = k => (s.lessons[k] || {}).title || '';
  return mergeDict(s.dict.teacher, derive(Object.entries(s.asg).map(([aid, a]) => ({ aid, D: a.D })), titles), s.dict.student);
}

export function tDict() {
  const s = stu(), all = merged(s), tags = [...new Set(all.map(e => e.tag).filter(Boolean))].sort();
  $('#tb').innerHTML = `<section><h2>Словарь ученика</h2><p class="hint">Сюда автоматически попадают слова из заданий с галочкой «добавить в словарь» (обычно лексическая домашняя работа). Ученик добавляет свои слова сам, вы можете добавить свои. Слова из заданий и слова ученика здесь только для чтения.</p>
  <div class="kp"><div><b>${all.length}</b><span>слов всего</span></div><div><b>${all.filter(e => e.src === 'hw').length}</b><span>из заданий</span></div><div><b>${all.filter(e => e.src === 'student').length}</b><span>добавил ученик</span></div><div><b>${tags.length}</b><span>тем</span></div></div>
  <h3>Добавить слово</h3><div class="two3"><div class="fld"><label class="f" for="tw">Слово</label><input type="text" id="tw"></div><div class="fld"><label class="f" for="ttr">Перевод</label><input type="text" id="ttr"></div><div class="fld"><label class="f" for="tex">Пример</label><input type="text" id="tex"></div><div class="fld"><label class="f" for="ttag">Тег темы</label><input type="text" id="ttag" list="tl"><datalist id="tl">${tags.map(t => `<option value="${esc(t)}">`).join('')}</datalist></div></div>
  <div class="acts"><button class="p" ${act('tdAdd')}>Добавить</button></div></section>
  <section>${all.length ? '<table><tr><th>Слово</th><th>Перевод</th><th>Пример</th><th>Тема / урок</th><th>Источник</th><th></th></tr>' + all.map(e => `<tr><td><b>${esc(e.w)}</b> <button class="l" ${act('tdSay', e.id)} aria-label="Произношение">▶</button></td><td>${esc(e.t)}</td><td>${esc(e.e || '')}</td><td>${e.tag ? `<span class="chip">${esc(e.tag)}</span> ` : ''}${e.lt || e.ld ? `<span class="chip">${esc(e.lt || 'Урок')}${e.ld ? ' · ' + fd(e.ld).slice(0, 5) : ''}</span>` : ''}</td><td>${SRC[e.src]}</td><td>${e.src === 'teacher' ? `<button class="l" ${act('tdDel', e.id)}>Удалить</button>` : ''}</td></tr>`).join('') + '</table>' : '<p class="hint">Словарь пока пуст.</p>'}</section>`;
}
const save = async s => { const r = await call('t.dictSave', { sid: s.id, entries: s.dict.teacher }); s.dict.teacher = r.entries; tDict(); };
export const tdictActions = {
  tdSay: (el, id) => { const e = merged(stu()).find(x => x.id === id); if (e) speak(e.w); },
  tdAdd: async () => {
    const s = stu(), w = $('#tw').value.trim(), t = $('#ttr').value.trim();
    if (!w || !t) { toast('Заполните слово и перевод'); return; }
    s.dict.teacher = [...s.dict.teacher, { w, t, e: $('#tex').value, tag: $('#ttag').value, ld: new Date().toISOString().slice(0, 10) }];
    await save(s); toast('Добавлено');
  },
  tdDel: async (el, id) => { const s = stu(); s.dict.teacher = s.dict.teacher.filter(e => e.id !== id); await save(s); }
};
