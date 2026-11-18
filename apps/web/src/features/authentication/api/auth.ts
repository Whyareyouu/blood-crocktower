import { api, APIError } from '@shared/api';
import type { CSRFToken, Session } from '@shared/api';

export const restoreSession = async (signal: AbortSignal): Promise<Session | null> => {
  try {
    return await api<Session>('/auth/session', { signal });
  } catch (error) {
    if (error instanceof APIError && error.status === 401) return null;
    throw error;
  }
};

export const authenticateAccount = async (mode: 'login' | 'register', data: FormData) => {
  const csrf = await api<CSRFToken>('/auth/csrf');
  return api<Session>(mode === 'register' ? '/auth/register' : '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf.csrfToken },
    body: JSON.stringify({ login: data.get('login'), password: data.get('password') }),
  });
};

export const logoutAccount = async () => {
  // Актуальный токен учитывает вход/выход в соседней вкладке.
  const csrf = await api<CSRFToken>('/auth/csrf');
  await api<void>('/auth/logout', {
    method: 'POST',
    headers: { 'X-CSRF-Token': csrf.csrfToken },
  });
};
