// Единая точка входа сервера: POST /api/rpc { op, ... }. Проверки безопасности выполняются здесь, до любой операции.
import crypto from 'node:crypto';
import { sha256 } from './crypto.js';
import { createAuth } from './auth.js';
import { teacherOps, AUDITED } from './ops-teacher.js';
import { studentOps } from './ops-student.js';
import { httpErr } from './http.js';
import { diagnose } from './diagnose.js';

const BASE_HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

/** @param {{store:any, env:Record<string,string|undefined>, now?:()=>number}} o */
export function createApp({ store, env, now = () => Date.now() }) {
  const auth = createAuth({ store, env });
  const reply = (status, json, extra = {}) => ({ status, json, headers: Object.assign({}, BASE_HEADERS, extra) });

  async function handle({ method, headers, body, ip }) {
    const h = Object.fromEntries(Object.entries(headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
    try {
      if (method !== 'POST') throw httpErr(405, 'method');
      if (!auth.originOk(h)) throw httpErr(403, 'forbidden');
      if (h['x-wt'] !== '1' || !String(h['content-type'] || '').includes('application/json')) throw httpErr(400, 'bad request');
      const b = body && typeof body === 'object' ? body : {};
      const ipHash = sha256(String(h['x-forwarded-for'] || ip || 'x').split(',')[0].trim()).slice(0, 16);
      const ctx = { store, now, ipHash, env };

      if (b.op === 'sys.check') return reply(200, await diagnose({ env, store, now }));
      if (b.op === 't.login') {
        const cookie = await auth.login(b.password, ipHash);
        return reply(200, { ok: true }, { 'Set-Cookie': cookie });
      }
      if (b.op === 't.logout') return reply(200, { ok: true }, { 'Set-Cookie': await auth.logout(h) });

      if (typeof b.op === 'string' && b.op.startsWith('t.')) {
        const fn = teacherOps[b.op];
        if (!fn) throw httpErr(400, 'unknown op');
        if (!(await auth.session(h))) throw httpErr(401, 'auth');
        const r = await fn(ctx, b);
        if (AUDITED.includes(b.op)) await store.log({ t: now(), op: b.op, sid: b.sid || (r && r.s && r.s.id) || undefined, aid: b.aid || undefined, lid: b.lid || undefined });
        return reply(200, r || { ok: true });
      }
      const fn = studentOps[b.op];
      if (!fn) throw httpErr(400, 'unknown op');
      return reply(200, await fn(ctx, b));
    } catch (e) {
      if (!e.status) console.error(e);
      return reply(e.status || 500, { error: e.expose ? e.message : e.status ? 'error' : 'Ошибка сервера' });
    }
  }
  return { handle };
}

export { crypto };
