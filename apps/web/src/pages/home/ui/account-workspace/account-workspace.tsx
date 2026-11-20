'use client';

import type { AuthMode } from '@features/authentication';
import { useEffect } from 'react';
import { Lobby, RoomBrowser } from '@widgets/lobby';
import { AccountPanel, useAccount } from '@features/authentication';
import { Text } from '@shared/ui';

const AccountWorkspace = ({
  mode,
  account,
  invite,
}: {
  mode?: AuthMode;
  account: boolean;
  invite?: string;
}) => {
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
          invite={invite}
          onLogout={logout}
          logoutPending={busy}
        />
      ) : (
        <RoomBrowser />
      )}
      {session && error && (
        <Text role="alert" className="text-destructive">
          {error}
        </Text>
      )}
      {(mode || (account && !session)) && (
        <AccountPanel
          invite={invite}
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
