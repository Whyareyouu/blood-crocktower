'use client';

import type { AuthMode } from '@features/authentication';
import { useRouter } from 'next/navigation';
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
  const router = useRouter();
  const { loading, busy, heading, session, logout, authenticate, error, expire } = useAccount(
    mode ?? 'login',
  );

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    if (mode) {
      const query = invite ? `?invite=${encodeURIComponent(invite)}` : '';
      router.replace(`/${query}${window.location.hash}`);
      return;
    }
    const frame = requestAnimationFrame(() => document.getElementById('main-content')?.focus());
    return () => cancelAnimationFrame(frame);
  }, [invite, mode, router, userId]);

  return (
    <>
      {session && !mode ? (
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
