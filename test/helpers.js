import { createApp } from '../server/app.js';
import { createStore } from '../server/store.js';
import { deriveKey } from '../server/crypto.js';
import { MemoryRedis } from '../server/memory-redis.js';

export const ENV = { TEACHER_PASSWORD: 'pw-test-1234', DATA_ENCRYPTION_KEY: 'test-key-0123456789abcdef', WT_INSECURE_COOKIES: '1' };

export function setup(env = ENV) {
  const redis = new MemoryRedis();
  const store = createStore(redis, deriveKey(env.DATA_ENCRYPTION_KEY));
  const app = createApp({ store, env });
  const call = async (body, cookie = '', extra = {}) => {
    const r = await app.handle({ method: 'POST', headers: Object.assign({ 'content-type': 'application/json', 'x-wt': '1', cookie, host: 'x.test' }, extra.headers), body, ip: extra.ip || '1.1.1.1' });
    return { status: r.status, json: r.json, cookie: (r.headers['Set-Cookie'] || '').split(';')[0] };
  };
  const login = async () => (await call({ op: 't.login', password: env.TEACHER_PASSWORD })).cookie;
  return { redis, store, app, call, login };
}

export const sampleD = (aid, extra = {}) => Object.assign({
  aid, title: 'Travel', date: '2026-11-23', level: 'mid', types: ['ch', 'ty', 'so'], nw: 5, custom: [], extras: [], plan: [1, 3, 7], showSub: true,
  words: [{ w: 'apple', t: 'яблоко', e: 'I eat an apple every day.' }, { w: 'borrow', t: 'одалживать', e: 'Can I borrow your pen?' }, { w: 'journey', t: 'путешествие', e: '' }]
}, extra);
