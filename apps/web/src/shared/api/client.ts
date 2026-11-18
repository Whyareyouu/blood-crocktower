export class APIError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export const api = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: 'same-origin',
    cache: 'no-store',
    signal: init?.signal ?? AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new APIError(
      body?.message || 'Сервис недоступен. Повторите попытку позже.',
      response.status,
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
};
