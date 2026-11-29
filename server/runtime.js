// Сборка хранилища и приложения из переменных окружения (один раз на «холодный старт» функции).
import { Redis } from '@upstash/redis';
import { createApp } from './app.js';
import { createStore } from './store.js';
import { deriveKey } from './crypto.js';

let store, app;
export function getStore() {
  if (store) return store;
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (!url || !token) { const e = new Error('База данных не подключена (см. README)'); e.expose = true; throw e; }
  // automaticDeserialization: false, потому что мы сами храним зашифрованные строки
  store = createStore(new Redis({ url, token, automaticDeserialization: false }), deriveKey(process.env.DATA_ENCRYPTION_KEY));
  return store;
}
export function getApp() {
  if (!app) app = createApp({ store: getStore(), env: process.env });
  return app;
}
