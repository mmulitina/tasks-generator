// Мини-имитация Redis в памяти: для локального запуска (npm run dev) и тестов.
export class MemoryRedis {
  constructor() { this.kv = new Map(); this.sets = new Map(); this.lists = new Map(); this.exp = new Map(); }
  _alive(k) { const e = this.exp.get(k); if (e && Date.now() > e) { this.kv.delete(k); this.exp.delete(k); } }
  async get(k) { this._alive(k); return this.kv.has(k) ? this.kv.get(k) : null; }
  async set(k, v, opt) { this.kv.set(k, String(v)); if (opt && opt.ex) this.exp.set(k, Date.now() + opt.ex * 1000); else this.exp.delete(k); return 'OK'; }
  async del(...ks) { let n = 0; ks.forEach(k => { n += (this.kv.delete(k) || this.sets.delete(k) || this.lists.delete(k)) ? 1 : 0; }); return n; }
  async mget(...ks) { return Promise.all(ks.map(k => this.get(k))); }
  async incr(k) { this._alive(k); const n = Number(this.kv.get(k) || 0) + 1; this.kv.set(k, String(n)); return n; }
  async expire(k, s) { this.exp.set(k, Date.now() + s * 1000); return 1; }
  async sadd(k, m) { if (!this.sets.has(k)) this.sets.set(k, new Set()); this.sets.get(k).add(m); return 1; }
  async srem(k, m) { const s = this.sets.get(k); return s && s.delete(m) ? 1 : 0; }
  async smembers(k) { return [...(this.sets.get(k) || [])]; }
  async lpush(k, v) { const l = this.lists.get(k) || []; l.unshift(String(v)); this.lists.set(k, l); return l.length; }
  async ltrim(k, a, b) { const l = this.lists.get(k); if (l) this.lists.set(k, l.slice(a, b + 1)); return 'OK'; }
  async lrange(k, a, b) { return (this.lists.get(k) || []).slice(a, b + 1); }
}
