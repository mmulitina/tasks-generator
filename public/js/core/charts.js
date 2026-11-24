// Простая столбчатая диаграмма в SVG (без библиотек). items: [{v: 0..100, l: подпись}]
import { esc } from './util.js';

export function trend(items, empty = 'No data yet.') {
  if (!items.length) return `<p class="mut">${esc(empty)}</p>`;
  const w = Math.max(260, items.length * 44);
  return `<svg viewBox="0 0 ${w} 130" width="100%" style="max-width:${w}px" role="img" aria-label="Accuracy chart">` + items.map((x, i) => {
    const h = Math.round(x.v * 0.9), X = i * 44 + 9;
    return `<rect x="${X}" y="${100 - h}" width="26" height="${h}" rx="5" fill="${x.v < 60 ? 'var(--bad)' : 'var(--ac)'}"/><text x="${X + 13}" y="${94 - h}" text-anchor="middle" font-size="11" fill="currentColor">${x.v}</text><text x="${X + 13}" y="118" text-anchor="middle" font-size="10" fill="var(--mut)">${esc(x.l)}</text>`;
  }).join('') + '</svg>';
}
