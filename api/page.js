// Vercel Function: GET /api/page?t=<билет>. Отдаёт HTML-упражнение из библиотеки в изолированном виде.
import { getStore } from '../server/runtime.js';
import { servePage } from '../server/page.js';

export default async function handler(req, res) {
  try {
    const t = new URL(req.url, 'http://x').searchParams.get('t');
    const r = await servePage({ store: getStore(), t });
    Object.entries(r.headers).forEach(([k, v]) => res.setHeader(k, v));
    res.status(r.status).send(r.body);
  } catch (e) { res.status(500).send('Error'); }
}
