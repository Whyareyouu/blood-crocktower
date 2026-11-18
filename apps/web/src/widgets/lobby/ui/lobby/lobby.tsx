'use client';

import styles from './style.module.css';
import type { Session } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { useLobby } from '../../model/use-lobby';
import { LobbyContext, useLobbyContext } from '../../model/context';
import { ActiveRoom } from '../active-room';
import { RoomBrowser } from '../room-browser';

const LobbyContent = () => {
  const { connection, online, handleReconnect, error, roomId } = useLobbyContext();

  return (
    <div className={styles['lobby']}>
      <div className={styles['connection']}>
        <Text role="status">{connection}</Text>
        {!online && <Button onClick={handleReconnect}>Повторить подключение</Button>}
      </div>
      {error && (
        <Text role="alert" className={styles['error']}>
          {error}
        </Text>
      )}
      <RoomBrowser />
      {roomId && <ActiveRoom />}
    </div>
  );
};

const Lobby = ({ session, onExpired }: { session: Session; onExpired: () => void }) => {
  const model = useLobby({ session, onExpired });

  return (
    <LobbyContext value={{ ...model, session }}>
      <LobbyContent />
    </LobbyContext>
  );
};

export default Lobby;
