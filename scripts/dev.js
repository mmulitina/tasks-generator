// Локальный запуск без Vercel: npm run dev → http://localhost:3000
// Данные в памяти (пропадают при перезапуске), если не заданы KV_REST_API_URL / KV_REST_API_TOKEN.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server/app.js';
import { createStore } from '../server/store.js';
import { deriveKey } from '../server/crypto.js';
import { MemoryRedis } from '../server/memory-redis.js';
import { servePage } from '../server/page.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const env = Object.assign({ TEACHER_PASSWORD: 'dev-password', DATA_ENCRYPTION_KEY: 'dev-only-key-0123456789', WT_INSECURE_COOKIES: '1' }, process.env);
let redis = new MemoryRedis();
if ((env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL) && (env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN)) {
  const { Redis } = await import('@upstash/redis');
  redis = new Redis({ url: env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL, token: env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN, automaticDeserialization: false });
}
const store = createStore(redis, deriveKey(env.DATA_ENCRYPTION_KEY));
const app = createApp({ store, env });
// те же заголовки безопасности, что на Vercel (включая строгую CSP), чтобы ошибки находились локально
const SEC = Object.fromEntries((JSON.parse(fs.readFileSync(path.join(root, '..', 'vercel.json'), 'utf8')).headers[0].headers).map(h => [h.key, h.value]));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

export function createServer() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/rpc') {
      let raw = '';
      for await (const c of req) raw += c;
      let body = {}; try { body = JSON.parse(raw || '{}'); } catch (e) { /* пустое тело */ }
      const r = await app.handle({ method: req.method, headers: req.headers, body, ip: req.socket.remoteAddress });
      Object.entries(r.headers || {}).forEach(([k, v]) => res.setHeader(k, v));
      res.writeHead(r.status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r.json));
      return;
    }
    if (url.pathname === '/api/page') {
      const r = await servePage({ store, t: url.searchParams.get('t') });
      res.writeHead(r.status, r.headers); res.end(r.body);
      return;
    }
    let p = url.pathname;
    if (p === '/teacher') p = '/teacher.html'; else if (p.startsWith('/s/')) p = '/student.html'; else if (p === '/') p = '/index.html';
    const file = path.normalize(path.join(root, p));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, Object.assign({ 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }, SEC));
    fs.createReadStream(file).pipe(res);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(env.PORT) || 3000;
  createServer().listen(port, () => console.log(`http://localhost:${port}/teacher   пароль: ${env.TEACHER_PASSWORD}`));
}
