// Vercel Function: адаптер между Vercel и createApp. Вся логика в server/.
import { Redis } from '@upstash/redis';
import { createApp } from '../server/app.js';
import { createStore } from '../server/store.js';
import { deriveKey } from '../server/crypto.js';

let app;
function getApp() {
  if (app) return app;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) { const e = new Error('База данных не подключена (см. README)'); e.expose = true; throw e; }
  // automaticDeserialization: false, потому что мы сами храним зашифрованные строки
  const redis = new Redis({ url, token, automaticDeserialization: false });
  app = createApp({ store: createStore(redis, deriveKey(process.env.DATA_ENCRYPTION_KEY)), env: process.env });
  return app;
}

export default async function handler(req, res) {
  try {
    const r = await getApp().handle({ method: req.method, headers: req.headers, body: req.body, ip: req.socket && req.socket.remoteAddress });
    Object.entries(r.headers || {}).forEach(([k, v]) => res.setHeader(k, v));
    res.status(r.status).json(r.json);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(500).json({ error: e.expose ? e.message : 'Сервер не настроен: проверьте переменные окружения' });
  }
}
