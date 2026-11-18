'use client';
import type { AuthMode } from '@features/authentication';

import { CatalogProvider } from '@entities/role';

import { Lobby } from '@widgets/lobby';
import { AccountPanel, useAccount } from '@features/authentication';

const AccountWorkspace = ({ mode }: { mode: AuthMode }) => {
  const {
    loading,
    busy,
    heading,
    session,
    logout,

    authenticate,
    error,
    expire,
  } = useAccount(mode);

  return (
    <>
      <AccountPanel
        loading={loading}
        busy={busy}
        heading={heading}
        session={session}
        logout={logout}
        mode={mode}
        authenticate={authenticate}
        error={error}
      />
      {session && (
        <CatalogProvider>
          <Lobby session={session} onExpired={expire} />
        </CatalogProvider>
      )}
    </>
  );
};

export default AccountWorkspace;
