import { api } from './client';
import type { CSRFToken } from './generated';

export const change = async <T>(path: string, method = 'PUT', body?: object): Promise<T> => {
  // Учитывает замену cookie при входе в соседней вкладке.
  const csrf = await api<CSRFToken>('/auth/csrf');
  return api<T>(path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrf.csrfToken,
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
};
