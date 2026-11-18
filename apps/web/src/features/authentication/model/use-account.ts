import { clearPrivateQueries } from './session-cache';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useClientState } from '@shared/model';
import type { Session } from '@shared/api';
import { APIError } from '@shared/api';
import { useCallback, useRef } from 'react';
import { authenticateAccount, logoutAccount, restoreSession } from '../api/auth';
export type AuthMode = 'login' | 'register';
export const useAccount = (mode: AuthMode) => {
  const client = useQueryClient();
  const restored = useQuery({
    queryKey: ['auth', 'session'],
    queryFn: ({ signal }) => restoreSession(signal),
    retry: false,
  });
  const session = restored.data ?? null;
  const loading = restored.isPending;
  const setSession = useCallback(
    (value: Session | null) => {
      client.setQueryData(['auth', 'session'], value);
      if (!value) clearPrivateQueries(client);
    },
    [client],
  );
  const authentication = useMutation({
    mutationFn: (data: FormData) => authenticateAccount(mode, data),
  });
  const leaving = useMutation({ mutationFn: logoutAccount });
  const [busy, setBusy] = useClientState(false);
  const [error, setError] = useClientState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const expire = useCallback(() => {
    setSession(null);
    setError('Сессия завершена. Войдите снова.');
  }, [setSession, setError]);
  const authenticate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setError('');
    try {
      const result = await authentication.mutateAsync(data);
      form.reset();
      setSession(result);
      requestAnimationFrame(() => heading.current?.focus());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка соединения.');
    } finally {
      setBusy(false);
    }
  };
  const logout = async () => {
    if (!session) return;
    setBusy(true);
    setError('');
    try {
      await leaving.mutateAsync();
      setSession(null);
      requestAnimationFrame(() => heading.current?.focus());
    } catch (err) {
      if (err instanceof APIError && err.status === 401) {
        setSession(null);
      } else {
        setError(err instanceof Error ? err.message : 'Ошибка соединения.');
      }
    } finally {
      setBusy(false);
    }
  };
  return {
    loading,
    busy,
    heading,
    session,
    logout,
    mode,
    authenticate,
    error: error || (restored.error?.message ?? ''),
    expire,
  };
};
