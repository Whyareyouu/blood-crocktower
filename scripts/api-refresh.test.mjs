import assert from 'node:assert/strict';
import test from 'node:test';

const response = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const session = { user: { id: 'alice', login: 'alice' }, csrfToken: 'new-csrf' };

test('параллельные 401 выполняют один refresh и сохраняют тело, CSRF и ключ запроса', async () => {
  const { api } = await import('../apps/web/src/shared/api/client.ts?parallel');
  const original = globalThis.fetch;
  let ready = false, rotations = 0;
  const attempts = [];
  globalThis.fetch = async (path, init) => {
    if (path.endsWith('/auth/csrf')) return response(200, { csrfToken: 'bootstrap' });
    if (path.endsWith('/auth/refresh')) { rotations++; await new Promise(resolve => setTimeout(resolve, 5)); ready = true; return response(200, session); }
    attempts.push(init);
    return ready ? response(200, { ok: true }) : response(401, { code: 'access_expired' });
  };
  try {
    const init = { method: 'POST', body: '{"command":"test"}', headers: { 'X-CSRF-Token': 'old', 'Idempotency-Key': 'same-command' } };
    await Promise.all([api('/rooms/test', init), api('/rooms/test', init)]);
    assert.equal(rotations, 1);
    assert.equal(attempts.length, 4);
    for (const retried of attempts.slice(2)) {
      assert.equal(retried.body, init.body);
      assert.equal(retried.headers.get('X-CSRF-Token'), 'new-csrf');
      assert.equal(retried.headers.get('Idempotency-Key'), 'same-command');
    }
  } finally { globalThis.fetch = original; }
});

test('невалидный refresh и повторный 401 не создают бесконечные повторы', async () => {
  const { api } = await import('../apps/web/src/shared/api/client.ts?invalid');
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async (path) => { calls++; return path.endsWith('/auth/csrf') ? response(200, { csrfToken: 'csrf' }) : response(401, { code: 'unauthenticated' }); };
  try { await assert.rejects(api('/auth/session'), { status: 401 }); assert.equal(calls, 3); }
  finally { globalThis.fetch = original; }
});

test('ошибка входа не вызывает refresh', async () => {
  const { api } = await import('../apps/web/src/shared/api/client.ts?login');
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return response(401, { code: 'unauthenticated' }); };
  try { await assert.rejects(api('/auth/login', { method: 'POST' }), { status: 401 }); assert.equal(calls, 1); }
  finally { globalThis.fetch = original; }
});

test('анонимное открытие страницы без refresh-cookie не запускает обновление', async () => {
  const { api } = await import('../apps/web/src/shared/api/client.ts?anonymous');
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response('{"code":"unauthenticated"}', {status:401,headers:{'X-Auth-Refresh':'unavailable'}});
  };
  try { await assert.rejects(api('/auth/session'),{status:401}); assert.equal(calls,1); }
  finally { globalThis.fetch = original; }
});
