// Самодиагностика установки: что задано, доступна ли база, читаются ли записи. Возвращает только «да/нет» и короткие причины.
const short = e => String((e && e.message) || e).replace(/https?:\/\/\S+/g, '<url>').slice(0, 160);

export async function diagnose({ env, store, buildError, now = () => Date.now() }) {
  const r = {
    env: {
      TEACHER_PASSWORD: !!env.TEACHER_PASSWORD,
      DATA_ENCRYPTION_KEY: String(env.DATA_ENCRYPTION_KEY || '').length >= 16,
      REDIS_URL: !!(env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL),
      REDIS_TOKEN: !!(env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN)
    },
    redis: 'не проверено', records: null
  };
  if (buildError || !store) { r.redis = 'не удалось подключиться: ' + short(buildError || 'нет хранилища'); return r; }
  try { await store.put('sys:ping', { t: now() }, 60); const v = await store.get('sys:ping'); r.redis = v && v.t ? 'ok' : 'пустой ответ'; }
  catch (e) { r.redis = short(e); return r; }
  try {
    let bad = 0;
    for (const id of await store.smembers('students')) { try { await store.get('stu:' + id); } catch (e) { bad++; } }
    r.records = { unreadable: bad };
  } catch (e) { r.records = short(e); }
  return r;
}
