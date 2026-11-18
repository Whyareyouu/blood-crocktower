import { api } from '@shared/api';
import type { CSRFToken, Session } from '@shared/api';
export const restoreSession = async (signal: AbortSignal): Promise<Session | null> => {
  const response = await fetch('/api/v1/auth/session', { cache: 'no-store', signal });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('Не удалось восстановить сессию. Обновите страницу.');
  return response.json();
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
