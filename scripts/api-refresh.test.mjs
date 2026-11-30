import assert from 'node:assert/strict';
import test from 'node:test';

const response = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const session = { user: { id: 'alice', login: 'alice' }, csrfToken: 'new-csrf' };

const webLocks = {
  request: (name, callback) => {
    assert.equal(name, 'blood-refresh');
    return callback();
  },
};
const mockNavigatorLocks = (t, locks) =>
  t.mock.method(globalThis, 'navigator', () => ({ locks }), { getter: true });

test('параллельные 401 выполняют один refresh и сохраняют тело, CSRF и ключ запроса', async (t) => {
  mockNavigatorLocks(t, webLocks);
  const { api } = await import('../apps/web/src/shared/api/client.ts?parallel');
  let ready = false;
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (path, init) => {
    requests.push({ path, init });
    if (path === '/api/v1/auth/session') return response(401, { code: 'access_expired' });
    if (path === '/api/v1/auth/csrf') return response(200, { csrfToken: 'bootstrap' });
    if (path === '/api/v1/auth/refresh') {
      ready = true;
      return response(200, session);
    }
    return ready ? response(200, { ok: true }) : response(401, { code: 'access_expired' });
  });

  const init = {
    method: 'POST',
    body: '{"command":"test"}',
    headers: { 'X-CSRF-Token': 'old', 'Idempotency-Key': 'same-command' },
  };
  await Promise.all([api('/rooms/test', init), api('/rooms/test', init)]);
  assert.deepEqual(
    requests.map(({ path }) => path),
    [
      '/api/v1/rooms/test',
      '/api/v1/rooms/test',
      '/api/v1/auth/session',
      '/api/v1/auth/csrf',
      '/api/v1/auth/refresh',
      '/api/v1/rooms/test',
      '/api/v1/rooms/test',
    ],
  );
  for (const { init: retried } of requests.slice(-2)) {
    assert.equal(retried.body, init.body);
    assert.equal(retried.headers.get('X-CSRF-Token'), 'new-csrf');
    assert.equal(retried.headers.get('Idempotency-Key'), 'same-command');
  }
});

test('невалидный refresh завершает запрос без повтора', async (t) => {
  mockNavigatorLocks(t, webLocks);
  const { api } = await import('../apps/web/src/shared/api/client.ts?invalid');
  const paths = [];
  t.mock.method(globalThis, 'fetch', async (path) => {
    paths.push(path);
    return path === '/api/v1/auth/csrf'
      ? response(200, { csrfToken: 'csrf' })
      : response(401, { code: 'unauthenticated' });
  });

  await assert.rejects(api('/auth/session'), { status: 401 });
  assert.deepEqual(paths, [
    '/api/v1/auth/session',
    '/api/v1/auth/session',
    '/api/v1/auth/csrf',
    '/api/v1/auth/refresh',
  ]);
});

test('повторный 401 после успешного refresh завершает запрос без Web Locks', async (t) => {
  mockNavigatorLocks(t, undefined);
  const { api } = await import('../apps/web/src/shared/api/client.ts?retry');
  const paths = [];
  t.mock.method(globalThis, 'fetch', async (path) => {
    paths.push(path);
    if (path === '/api/v1/auth/csrf') return response(200, { csrfToken: 'csrf' });
    if (path === '/api/v1/auth/refresh') return response(200, session);
    return response(401, { code: 'unauthenticated' });
  });

  await assert.rejects(api('/rooms/test'), { status: 401 });
  assert.deepEqual(paths, [
    '/api/v1/rooms/test',
    '/api/v1/auth/csrf',
    '/api/v1/auth/refresh',
    '/api/v1/rooms/test',
  ]);
});

test('ошибка входа не вызывает refresh', async (t) => {
  const { api } = await import('../apps/web/src/shared/api/client.ts?login');
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    response(401, { code: 'unauthenticated' }),
  );

  await assert.rejects(api('/auth/login', { method: 'POST' }), { status: 401 });
  assert.equal(fetch.mock.callCount(), 1);
});

test('анонимное открытие страницы без refresh-cookie не запускает обновление', async (t) => {
  const { api } = await import('../apps/web/src/shared/api/client.ts?anonymous');
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response('{"code":"unauthenticated"}', {
        status: 401,
        headers: { 'X-Auth-Refresh': 'unavailable' },
      }),
  );

  await assert.rejects(api('/auth/session'), { status: 401 });
  assert.equal(fetch.mock.callCount(), 1);
});
