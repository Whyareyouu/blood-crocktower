import styles from './style.module.css';
import { Title } from '@shared/ui';
import type { RoomSummary } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { modes, scripts, states } from '../../lib/constants';
import { useLobbyContext } from '../../model/context';

export const RoomCard = ({ r }: { r: RoomSummary }) => {
  const { mine, blocked, selectRoom, join, action, applications, change, setApplications } =
    useLobbyContext();

  const handleOpenRoom = () => {
    return selectRoom(r.id);
  };

  const handleJoinRoom = () => {
    return void join(r.id);
  };

  const handleTravellerApplication = () => {
    return void action(async () => {
      const cancel = applications.includes(r.id);
      await change(`/rooms/${r.id}/traveller-requests/me`, cancel ? 'DELETE' : 'PUT');
      setApplications((list) => (cancel ? list.filter((id) => id !== r.id) : [...list, r.id]));
    });
  };

  return (
    <li className={styles['room-card']}>
      <Title as="h3" variant="subsection">
        {r.name}
      </Title>
      <Text>
        {scripts[r.script]}
        <br />
        {modes[r.mode]}
      </Text>
      <Text>
        Создатель: {r.creator.login}
        <br />
        Игроки: {r.playerCount} / {r.capacity} · {states[r.state]}
      </Text>
      {mine.includes(r.id) ? (
        <Button disabled={blocked} onClick={handleOpenRoom}>
          Открыть комнату
        </Button>
      ) : r.state === 'waiting' ? (
        <>
          <Text>{r.joinable ? 'Вход открыт' : 'Свободных мест нет'}</Text>
          <Button disabled={blocked || !r.joinable} onClick={handleJoinRoom}>
            Присоединиться
          </Button>
        </>
      ) : (
        <Button disabled={blocked} onClick={handleTravellerApplication}>
          {applications.includes(r.id) ? 'Отменить заявку Странником' : 'Подать заявку Странником'}
        </Button>
      )}
    </li>
  );
};
