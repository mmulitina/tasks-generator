// Озвучка и транскрипция: Free Dictionary API (dictionaryapi.dev), запасной вариант: голос устройства.
export const AC = {};
export async function info(word) {
  if (AC[word]) return AC[word];
  const r = { ipa: '', audio: '', def: '', ex: '', pos: '' };
  try {
    const res = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word.toLowerCase()));
    if (res.ok) {
      const j = await res.json(), au = [];
      for (const e of j) { if (!r.ipa && e.phonetic) r.ipa = e.phonetic; for (const p of e.phonetics || []) { if (!r.ipa && p.text) r.ipa = p.text; if (p.audio) au.push(p.audio); } }
      for (const e of j) for (const m of e.meanings || []) { if (!r.pos) r.pos = m.partOfSpeech || ''; for (const d of m.definitions || []) { if (!r.def && d.definition) r.def = d.definition; if (!r.ex && d.example) r.ex = d.example; } }
      r.audio = au.find(a => /-us\./.test(a)) || au[0] || '';
    }
  } catch (e) { /* словарь недоступен: будет голос устройства */ }
  return (AC[word] = r);
}
export function tts(s) { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = 'en-US'; u.rate = 0.85; speechSynthesis.speak(u); } catch (e) { /* нет синтеза речи */ } }
export async function speak(word) {
  const r = await info(word);
  if (r.audio && /^(https:)?\/\//.test(r.audio)) { try { await new Audio(r.audio.startsWith('//') ? 'https:' + r.audio : r.audio).play(); return; } catch (e) { /* упадём на голос устройства */ } }
  tts(word);
}
