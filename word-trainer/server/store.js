// Слой хранения: всё, что записывается в базу, шифруется. В открытом виде остаются только идентификаторы.
import { seal, open } from './crypto.js';

/** @param {any} redis клиент Redis (Upstash или MemoryRedis) @param {Buffer} key ключ шифрования */
export function createStore(redis, key) {
  return {
    async put(k, obj, ttl) { const v = seal(key, obj, k); return ttl ? redis.set(k, v, { ex: ttl }) : redis.set(k, v); },
    async get(k) { const v = await redis.get(k); return v == null ? null : open(key, v, k); },
    async mget(ks) {
      if (!ks.length) return [];
      const vs = await redis.mget(...ks);
      return vs.map((v, i) => (v == null ? null : open(key, v, ks[i])));
    },
    del: (...ks) => (ks.length ? redis.del(...ks) : 0),
    // индексы и идентификаторы (не содержат персональных данных)
    putRaw: (k, v, ttl) => (ttl ? redis.set(k, v, { ex: ttl }) : redis.set(k, v)),
    getRaw: k => redis.get(k),
    sadd: (k, m) => redis.sadd(k, m),
    srem: (k, m) => redis.srem(k, m),
    smembers: k => redis.smembers(k),
    /** Счётчик попыток: true, пока лимит не превышен. */
    async hit(bucket, limit, ttl) {
      const n = await redis.incr(bucket);
      if (n === 1) await redis.expire(bucket, ttl);
      return n <= limit;
    },
    async log(entry) { await redis.lpush('audit', seal(key, entry, 'audit')); await redis.ltrim('audit', 0, 499); },
    async audit(n = 100) { return (await redis.lrange('audit', 0, n - 1)).map(v => open(key, v, 'audit')); }
  };
}
