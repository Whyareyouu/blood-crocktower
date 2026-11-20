'use client';

import type { AuthMode } from '@features/authentication';
import { useEffect } from 'react';
import { Lobby, PublicRoomBrowser } from '@widgets/lobby';
import { AccountPanel, useAccount } from '@features/authentication';
import { Text } from '@shared/ui';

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
        <PublicRoomBrowser />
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
