// Vercel Function: адаптер между Vercel и createApp. Вся логика в server/.
import { getApp } from '../server/runtime.js';
import { diagnose } from '../server/diagnose.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'POST' && req.body && req.body.op === 'sys.check') {
      // диагностика работает, даже если приложение не удалось собрать (нет переменных окружения)
      let ready = null, buildError = null;
      try { ready = getApp(); } catch (e) { buildError = e; }
      res.setHeader('Cache-Control', 'no-store');
      if (ready) { const out = await ready.handle({ method: 'POST', headers: req.headers, body: req.body, ip: '' }); return res.status(out.status).json(out.json); }
      return res.status(200).json(await diagnose({ env: process.env, buildError }));
    }
    const r = await getApp().handle({ method: req.method, headers: req.headers, body: req.body, ip: req.socket && req.socket.remoteAddress });
    Object.entries(r.headers || {}).forEach(([k, v]) => res.setHeader(k, v));
    res.status(r.status).json(r.json);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(500).json({ error: e.expose ? e.message : 'Сервер не настроен: проверьте переменные окружения' });
  }
}
