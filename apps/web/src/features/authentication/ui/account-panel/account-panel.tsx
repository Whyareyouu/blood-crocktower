import type { AuthMode } from '../../model/use-account';
import styles from './style.module.css';
import { Title } from '@shared/ui';
import type { Session } from '@shared/api';
import { Button, Link, Text } from '@shared/ui';
import type { FormEvent, RefObject } from 'react';
import { AuthenticationForm } from '../authentication-form';

export const AccountPanel = ({
  loading,
  busy,
  heading,
  session,
  logout,
  mode,
  authenticate,
  error,
}: {
  loading: boolean;
  busy: boolean;
  heading: RefObject<HTMLHeadingElement | null>;
  session: Session | null;
  logout: () => Promise<void>;
  mode: AuthMode;
  authenticate: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  error: string;
}) => {
  return (
    <section
      className={styles.elementsection}
      aria-labelledby="account-title"
      aria-busy={loading || busy}
    >
      <Title as="h2" variant="section" id="account-title" ref={heading} tabIndex={-1}>
        {session ? `Вы вошли как ${session.user.login}` : 'Ваш аккаунт'}
      </Title>
      {loading ? (
        <Text role="status">Восстанавливаем сессию…</Text>
      ) : session ? (
        <>
          <Text>Аккаунт доступен на любом устройстве по вашему логину и паролю.</Text>
          <Button type="button" disabled={busy} onClick={logout}>
            {busy ? 'Выходим…' : 'Выйти из аккаунта'}
          </Button>
        </>
      ) : (
        <>
          <div className={styles['account-modes']} aria-label="Действие с аккаунтом">
            <Link href="/login" aria-current={mode === 'login' ? 'page' : undefined}>
              Вход
            </Link>
            <Link href="/register" aria-current={mode === 'register' ? 'page' : undefined}>
              Регистрация
            </Link>
          </div>
          <AuthenticationForm authenticate={authenticate} busy={busy} mode={mode} />
        </>
      )}
      {error && (
        <Text role="alert" className={styles['error']}>
          {error}
        </Text>
      )}
    </section>
  );
};
