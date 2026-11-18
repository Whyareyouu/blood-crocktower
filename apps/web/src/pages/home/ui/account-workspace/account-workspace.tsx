'use client';

import { Lobby } from '@widgets/lobby';
import { AccountPanel, useAccount } from '@features/authentication';
const AccountWorkspace = () => {
  const {
    loading,
    busy,
    heading,
    session,
    logout,
    register,
    handleLoginMode,
    handleRegistrationMode,
    authenticate,
    error,
    expire,
  } = useAccount();
  return (
    <>
      <AccountPanel
        loading={loading}
        busy={busy}
        heading={heading}
        session={session}
        logout={logout}
        register={register}
        handleLoginMode={handleLoginMode}
        handleRegistrationMode={handleRegistrationMode}
        authenticate={authenticate}
        error={error}
      />
      {session && <Lobby session={session} onExpired={expire} />}
    </>
  );
};
export default AccountWorkspace;
