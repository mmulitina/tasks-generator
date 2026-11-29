// Вход преподавателя: пароль из переменной окружения → серверная сессия (можно отозвать), cookie HttpOnly + SameSite=Strict.
import { sha256, rid, safeEq } from './crypto.js';
import { httpErr } from './http.js';

const DAYS = 30;

export function createAuth({ store, env }) {
  const secure = !env.WT_INSECURE_COOKIES; // локально по http можно отключить (см. scripts/dev.js)
  const NAME = secure ? '__Host-wt_s' : 'wt_s';
  const getId = h => { const c = String(h.cookie || '').split(/;\s*/).find(x => x.startsWith(NAME + '=')); return c ? c.slice(NAME.length + 1) : ''; };
  const cookie = (v, age) => `${NAME}=${v}; HttpOnly; ${secure ? 'Secure; ' : ''}SameSite=Strict; Path=/; Max-Age=${age}`;
  return {
    /** Сессия действует, пока не изменён TEACHER_PASSWORD: смена пароля отзывает все входы. */
    async session(h) {
      const id = getId(h);
      let s = null;
      try { s = id ? await store.get('sess:' + sha256(id)) : null; } catch (e) { s = null; } // сессия под другим ключом: просто войдите заново
      return s && s.pw === sha256(env.TEACHER_PASSWORD || '').slice(0, 12) ? s : null;
    },
    async login(password, ipHash) {
      const pw = env.TEACHER_PASSWORD;
      if (!pw) throw httpErr(500, 'Не задан TEACHER_PASSWORD');
      if (!(await store.hit('rl:login:' + ipHash, 10, 900)) || !(await store.hit('rl:login:all', 60, 3600))) throw httpErr(429, 'Слишком много попыток входа. Попробуйте позже.');
      if (!safeEq(password || '', pw)) throw httpErr(401, 'Неверный пароль');
      const id = rid('', 32);
      await store.put('sess:' + sha256(id), { created: Date.now(), pw: sha256(pw).slice(0, 12) }, DAYS * 86400);
      return cookie(id, DAYS * 86400);
    },
    async logout(h) { const id = getId(h); if (id) await store.del('sess:' + sha256(id)); return cookie('', 0); },
    /** Защита от CSRF: запрос должен идти с того же сайта. */
    originOk(h) {
      if (!h.origin) return true;
      const host = h['x-forwarded-host'] || h.host;
      try { return new URL(h.origin).host === host; } catch (e) { return false; }
    }
  };
}
