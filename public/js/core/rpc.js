// @ts-check
// Единственный способ общения с сервером: POST /api/rpc. Заголовок X-WT нужен серверу для защиты от CSRF.
export async function rpc(op, data = {}, keep = false) {
  const r = await fetch('/api/rpc', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-WT': '1' },
    body: JSON.stringify(Object.assign({ op }, data)), credentials: 'same-origin', keepalive: keep
  });
  let j = {};
  try { j = await r.json(); } catch (e) { /* не JSON */ }
  if (!r.ok) throw Object.assign(new Error(j.error || 'error'), { status: r.status });
  return j;
}
