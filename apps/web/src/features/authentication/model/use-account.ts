import { clearPrivateQueries } from './session-cache';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useClientState } from '@shared/model';
import type { Session } from '@shared/api';
import { APIError } from '@shared/api';
import { useEffect, useEffectEvent, useRef } from 'react';
import { authenticateAccount, logoutAccount, restoreSession } from '../api/auth';

export type AuthMode = 'login' | 'register';

export const useAccount = (mode: AuthMode) => {
  const client = useQueryClient();
  const {
    data: restoredSession,
    isPending: loading,
    error: restoreError,
  } = useQuery({
    queryKey: ['auth', 'session'],
    queryFn: ({ signal }) => restoreSession(signal),
    retry: false,
  });

  const session = restoredSession ?? null;

  const setSession = (value: Session | null) => {
    client.setQueryData(['auth', 'session'], value);
    if (!value) clearPrivateQueries(client);
  };

  const { mutateAsync: authenticateUser, isPending: authenticating } = useMutation({
    mutationFn: (data: FormData) => authenticateAccount(mode, data),
  });
  const { mutateAsync: logoutUser, isPending: loggingOut } = useMutation({
    mutationFn: logoutAccount,
  });

  const busy = authenticating || loggingOut;
  const [error, setError] = useClientState('');
  const heading = useRef<HTMLHeadingElement>(null);

  const expire = () => {
    setSession(null);
    if (session) setError('Сессия завершена. Войдите снова.');
  };

  const sessionExpired = useEffectEvent(expire);
  useEffect(() => {
    const listener = () => sessionExpired();

    window.addEventListener('blood:session-expired', listener);
    return () => window.removeEventListener('blood:session-expired', listener);
  }, []);

  const authenticate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError('');
    try {
      const result = await authenticateUser(data);
      form.reset();
      setSession(result);
      requestAnimationFrame(() => heading.current?.focus());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка соединения.');
    }
  };

  const logout = async () => {
    if (!session) return;
    setError('');
    try {
      await logoutUser();
      setSession(null);
      requestAnimationFrame(() => heading.current?.focus());
    } catch (err) {
      if (err instanceof APIError && err.status === 401) {
        setSession(null);
      } else {
        setError(err instanceof Error ? err.message : 'Ошибка соединения.');
      }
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
    error: error || (restoreError?.message ?? ''),
    expire,
  };
};
