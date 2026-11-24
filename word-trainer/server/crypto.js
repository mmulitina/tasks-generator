// Шифрование данных «на покое» (AES-256-GCM) и вспомогательные функции безопасности.
import crypto from 'node:crypto';

export const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('base64url');
export const rid = (prefix, bytes = 16) => prefix + crypto.randomBytes(bytes).toString('base64url');

/** Сравнение секретов за постоянное время. */
export const safeEq = (a, b) =>
  crypto.timingSafeEqual(crypto.createHash('sha256').update(String(a)).digest(), crypto.createHash('sha256').update(String(b)).digest());

/** Ключ шифрования выводится из DATA_ENCRYPTION_KEY. Без него сервер не стартует (fail closed). */
export function deriveKey(secret) {
  if (!secret || String(secret).length < 16) {
    const e = new Error('Не задан DATA_ENCRYPTION_KEY (строка от 16 символов)');
    e.expose = true;
    throw e;
  }
  return crypto.scryptSync(String(secret), 'word-trainer/v1', 32);
}

/** Шифрует объект. aad (имя ключа в базе) привязывает шифртекст к записи: подмена записи местами не пройдёт. */
export function seal(key, obj, aad = '') {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return ['v1', iv.toString('base64url'), c.getAuthTag().toString('base64url'), ct.toString('base64url')].join('.');
}

export function open(key, sealed, aad = '') {
  const [v, iv, tag, ct] = String(sealed).split('.');
  if (v !== 'v1' || !iv || !tag || !ct) throw new Error('bad ciphertext');
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
  d.setAAD(Buffer.from(aad));
  d.setAuthTag(Buffer.from(tag, 'base64url'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(ct, 'base64url')), d.final()]).toString('utf8'));
}
