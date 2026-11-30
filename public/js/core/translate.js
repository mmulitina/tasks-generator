// Подсказка перевода: бесплатный API MyMemory (без ключа, до ~5000 символов в сутки на устройство).
// На сервис уходит только выделенное слово. Если API недоступен или лимит исчерпан, вернётся пустой результат.
const cache = new Map();

export async function translate(word, to = 'ru') {
  const key = word.toLowerCase() + '|' + to;
  if (cache.has(key)) return cache.get(key);
  const out = { best: '', alts: [] };
  try {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 6000);
    const r = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(word) + '&langpair=en|' + to, { signal: ctl.signal });
    clearTimeout(timer);
    if (r.ok) {
      const j = await r.json();
      const good = t => !!t && !/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID/i.test(t) && t.trim().toLowerCase() !== word.trim().toLowerCase();
      const top = String((j.responseData && j.responseData.translatedText) || '').trim();
      if (good(top)) out.best = top;
      const seen = new Set([out.best.toLowerCase()]);
      for (const m of j.matches || []) {
        const t = String(m.translation || '').trim();
        if (good(t) && !seen.has(t.toLowerCase()) && t.length <= 60) { seen.add(t.toLowerCase()); out.alts.push(t); }
        if (out.alts.length >= 4) break;
      }
    }
  } catch (e) { /* нет сети или превышен лимит: подсказки не будет */ }
  cache.set(key, out);
  return out;
}
