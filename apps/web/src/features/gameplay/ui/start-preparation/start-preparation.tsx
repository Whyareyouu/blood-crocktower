import styles from './style.module.css';
import { Title } from '@shared/ui';
import type { GameCommand, GameGrimoire, GamePlayer, GameView, RoomView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { Change, Perform } from '../../model/types';
import { Setup } from '../setup';

export const StartPreparation = ({
  room,
  canStart,
  disabled,
  action,
  change,
  onView,
}: {
  room: RoomView;
  canStart: boolean;
  disabled: boolean;
  action: Perform;
  change: Change;
  onView: (view: GameView | null) => void;
}) => {
  const players: GamePlayer[] = room.participants
    .filter((p) => p.user.id !== room.storytellerId)
    .map((p, i) => ({
      id: p.user.id,
      name: p.user.login,
      seat: i,
      role: '',
      shownRole: '',
      alignment: '',
      alive: true,
      publicAlive: true,
      ghostVote: true,
      poisoned: false,
      protected: false,
      virginUsed: false,
      slayerUsed: false,
    }));
  const grimoire: GameGrimoire = {
    players,
    information: {},
    nightQueue: [],
    nightIndex: 0,
    choices: {},
    bluffs: [],
    redHerring: '',
  };
  const preview: GameView = {
    phase: 'preparation',
    day: 0,
    players,
    history: [],
    blockVotes: 0,
    tied: false,
  };

  const start = (body: object) =>
    void action(async () => {
      onView(await change<GameView>(`/rooms/${room.room.id}/game/start`, 'POST', body));
    });

  const handleStartWithAssignments = (command: GameCommand) => {
    return start({
      assignments: command.assignments,
      bluffs: command.bluffs,
      redHerring: command.redHerring,
    });
  };

  const handleStart = () => {
    return start({});
  };

  return (
    <div className={styles['game-panel']}>
      <Title as="h3" variant="subsection">
        Начало партии
      </Title>
      <Text>
        Все игроки получат случайные места на сервере, включая участников не в сети. Рассказчик не
        занимает игровое место.
      </Text>
      {!canStart ? (
        <Text>
          Начало подготовки объявит{' '}
          {room.room.mode === 'human_storyteller' ? 'Рассказчик' : 'создатель комнаты'}.
        </Text>
      ) : players.length > 15 && room.room.mode === 'human_storyteller' ? (
        <>
          <Text>
            До старта состава из 16–20 участников назначьте 5–15 обычных персонажей и роли
            Странников остальным. После жеребьёвки порядок мест сохранится.
          </Text>
          <Setup
            view={preview}
            grimoire={grimoire}
            script={room.room.script}
            disabled={disabled}
            submitLabel="Сохранить состав и начать подготовку"
            send={handleStartWithAssignments}
          />
        </>
      ) : (
        <Button disabled={disabled} onClick={handleStart}>
          Начать подготовку партии
        </Button>
      )}
    </div>
  );
};
