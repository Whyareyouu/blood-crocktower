'use client';

import type { AuthMode } from '../../model/use-account';
import { useRouter } from 'next/navigation';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Link,
  Text,
} from '@shared/ui';
import type { FormEvent, RefObject } from 'react';
import type { Session } from '@shared/api';
import { AuthenticationForm } from '../authentication-form';

export const AccountPanel = ({
  loading,
  invite,
  busy,
  heading,
  session,
  mode,
  authenticate,
  error,
}: {
  loading: boolean;
  invite?: string;
  busy: boolean;
  heading: RefObject<HTMLHeadingElement | null>;
  session: Session | null;
  logout: () => Promise<void>;
  mode: AuthMode;
  authenticate: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  error: string;
}) => {
  const router = useRouter();

  const otherAuthPath = mode === 'register' ? '/login' : '/register';

  const handleOpenChange = (open: boolean) => {
    if (!open) router.push('/');
  };

  if (session) return null;
  return (
    <Dialog open onOpenChange={handleOpenChange}>
      <DialogContent className="px-6 py-10 sm:px-10" aria-busy={loading || busy}>
        <DialogHeader>
          <Text className="m-0 font-heading text-2xl text-link">Кровь на часовой башне</Text>
          <DialogTitle ref={heading} tabIndex={-1}>
            {mode === 'register' ? 'Создать аккаунт' : 'Войти в аккаунт'}
          </DialogTitle>
          <DialogDescription>
            {mode === 'register' ? 'Уже есть аккаунт?' : 'Ещё нет аккаунта?'}{' '}
            <Link href={invite ? { pathname: otherAuthPath, query: { invite } } : otherAuthPath}>
              {mode === 'register' ? 'Войти' : 'Зарегистрироваться'}
            </Link>
          </DialogDescription>
        </DialogHeader>
        {loading ? (
          <Text role="status">Восстанавливаем сессию…</Text>
        ) : (
          <AuthenticationForm key={mode} authenticate={authenticate} busy={busy} mode={mode} />
        )}
        <Text role="alert" className="m-0 text-destructive">
          {error}
        </Text>
      </DialogContent>
    </Dialog>
  );
};
