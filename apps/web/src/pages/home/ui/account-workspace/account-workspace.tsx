'use client';

import type { AuthMode } from '@features/authentication';
import { useEffect } from 'react';
import { Lobby } from '@widgets/lobby';
import { AccountPanel, useAccount } from '@features/authentication';
import { Link, Text, Title } from '@shared/ui';

const AccountWorkspace = ({ mode, account }: { mode?: AuthMode; account: boolean }) => {
  const { loading, busy, heading, session, logout, authenticate, error, expire } = useAccount(
    mode ?? 'login',
  );

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    const frame = requestAnimationFrame(() => document.getElementById('main-content')?.focus());
    return () => cancelAnimationFrame(frame);
  }, [userId]);

  return (
    <>
      {session ? (
        <Lobby
          session={session}
          onExpired={expire}
          account={account}
          onLogout={logout}
          logoutPending={busy}
        />
      ) : (
        <>
          <Title as="h1" variant="main" ref={heading}>
            Найдите свою историю
          </Title>
          <Text className="max-w-(--text-measure) text-muted-foreground">
            Соберите жителей Вранского Леса, раскройте тайны города и найдите Демона. Три сценария,
            человек-Рассказчик или программное ведение.
          </Text>
          <section
            className="mt-8 grid gap-4 rounded-xl bg-card p-6 md:p-10"
            aria-labelledby="welcome-title"
            aria-busy={loading}
          >
            <Title as="h2" id="welcome-title">
              {loading ? 'Восстанавливаем сессию…' : 'Присоединяйтесь к игре'}
            </Title>
            <Text className="m-0 text-muted-foreground">
              Войдите, чтобы увидеть комнаты, создать своё лобби и продолжить сохранённые партии.
            </Text>
            <div className="flex flex-wrap gap-4">
              <Link
                href="/login"
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-6 py-2 text-primary-foreground no-underline hover:bg-primary-hover"
              >
                Войти
              </Link>
              <Link href="/register" className="inline-flex min-h-11 items-center px-4">
                Создать аккаунт
              </Link>
            </div>
          </section>
          <Text role="alert" className="text-destructive">
            {error}
          </Text>
        </>
      )}
      {session && (
        <Text role="alert" className="text-destructive">
          {error}
        </Text>
      )}
      {(mode || (account && !session)) && (
        <AccountPanel
          loading={loading}
          busy={busy}
          heading={heading}
          session={session}
          logout={logout}
          mode={mode ?? 'login'}
          authenticate={authenticate}
          error={error}
        />
      )}
    </>
  );
};

export default AccountWorkspace;
