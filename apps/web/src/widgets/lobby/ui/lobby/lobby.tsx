'use client';

import type { Session } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { CatalogProvider } from '@entities/role';
import { useLobby } from '../../model/use-lobby';
import { LobbyContext, useLobbyContext } from '../../model/context';
import { WatchRoom } from '../watch-room/watch-room';
import { ActiveRoom } from '../active-room';
import { RoomBrowser } from '../room-browser';
import { InviteDialog } from '../invite-dialog/invite-dialog';
import { AccountView } from '../account-view/account-view';

const LobbyContent = ({
  account,
  onLogout,
  logoutPending,
  invite,
}: {
  account: boolean;
  onLogout: () => Promise<void>;
  logoutPending: boolean;
  invite?: string;
}) => {
  const { connection, online, handleReconnect, error, roomId, watchRoomId, waiting } =
    useLobbyContext();

  const activeGame = !!roomId && !watchRoomId && !waiting;

  return (
    <div className="grid gap-6">
      {invite && <InviteDialog key={invite} roomId={invite} />}
      {watchRoomId ? (
        <CatalogProvider>
          <WatchRoom />
        </CatalogProvider>
      ) : roomId ? (
        <CatalogProvider>
          <ActiveRoom />
        </CatalogProvider>
      ) : account ? (
        <AccountView onLogout={onLogout} logoutPending={logoutPending} />
      ) : (
        <RoomBrowser />
      )}
      {!activeGame && (!online || roomId || watchRoomId || account) && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <Text role="status" className="m-0">
            {connection}
          </Text>
          {!online && (
            <Button type="button" variant="outline" onClick={handleReconnect}>
              Повторить подключение
            </Button>
          )}
        </div>
      )}
      {error && (
        <Text role="alert" className="m-0 text-destructive">
          {error}
        </Text>
      )}
    </div>
  );
};

const Lobby = ({
  session,
  onExpired,
  account = false,
  onLogout,
  logoutPending,
  invite,
}: {
  session: Session;
  onExpired: () => void;
  account?: boolean;
  onLogout: () => Promise<void>;
  logoutPending: boolean;
  invite?: string;
}) => {
  const model = useLobby({ session, onExpired });

  return (
    <LobbyContext value={{ ...model, session }}>
      <LobbyContent
        invite={invite}
        account={account}
        onLogout={onLogout}
        logoutPending={logoutPending}
      />
    </LobbyContext>
  );
};

export default Lobby;
