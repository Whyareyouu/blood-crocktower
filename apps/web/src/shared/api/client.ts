import type { CSRFToken, Session } from './generated';

export class APIError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let refreshing: Promise<Session> | null = null;
let generation = 0;

const request = (path: string, init?: RequestInit) =>
  fetch(`/api/v1${path}`, {
    ...init,
    credentials: 'same-origin',
    cache: 'no-store',
    signal: init?.signal ?? AbortSignal.timeout(10000),
  });

const result = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new APIError(
      body?.message || 'Сервис недоступен. Повторите попытку позже.',
      response.status,
      body?.code,
    );
  }

  return response.status === 204 ? (undefined as T) : response.json();
};

const expired = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('blood:session-expired'));
};

const rotate = async () => {
  const { csrfToken } = await result<CSRFToken>(await request('/auth/csrf'));

  return result<Session>(
    await request('/auth/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken },
      body: '{}',
    }),
  );
};

export const refreshSession = (): Promise<Session> => {
  if (refreshing) return refreshing;

  const refresh = async () => {
    // Web Locks координирует ротацию между вкладками одного origin.
    if (typeof navigator !== 'undefined' && navigator.locks) {
      return navigator.locks.request('blood-refresh', async () => {
        const current = await request('/auth/session');
        if (current.ok) return result<Session>(current);
        if (current.status !== 401) return result<Session>(current);

        return rotate();
      });
    }

    return rotate();
  };

  refreshing = refresh()
    .then((session) => {
      generation++;

      return session;
    })
    .catch((error: unknown) => {
      if (error instanceof APIError && error.status === 401) expired();

      throw error;
    })
    .finally(() => {
      refreshing = null;
    });

  return refreshing;
};

export const api = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const before = generation;
  let response = await request(path, init);
  const excluded = /^\/auth\/(login|register|refresh|csrf|logout)(?:\?|$)/.test(path);

  if (
    response.status === 401 &&
    !excluded &&
    response.headers.get('X-Auth-Refresh') !== 'unavailable'
  ) {
    const session =
      before === generation
        ? await refreshSession()
        : await result<Session>(await request('/auth/session'));
    if (init?.signal?.aborted) throw init.signal.reason;
    const headers = new Headers(init?.headers);
    if (headers.has('X-CSRF-Token')) headers.set('X-CSRF-Token', session.csrfToken);

    // Тот же body и Idempotency-Key; повтор выполняется не более одного раза.
    response = await request(path, { ...init, headers });
    if (response.status === 401) expired();
  }

  return result<T>(response);
};
