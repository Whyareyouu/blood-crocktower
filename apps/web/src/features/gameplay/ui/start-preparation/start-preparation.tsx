import styles from './style.module.css';
import { Title } from '@shared/ui';
import type { GameCommand, GameGrimoire, GamePlayer, GameView, RoomView } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Text,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Input,
} from '@shared/ui';
import type { ChangeEvent } from 'react';
import { Change, Perform } from '../../model/types';
import { Setup } from '../setup';

export const StartPreparation = ({
  room,
  canStart,
  disabled,
  action,
  change,
  onView,
  compact = false,
}: {
  room: RoomView;
  canStart: boolean;
  disabled: boolean;
  action: Perform;
  change: Change;
  onView: (view: GameView | null) => void;
  compact?: boolean;
}) => {
  const [manualRulings, setManualRulings] = useClientState(false);

  const human = room.room.mode === 'human_storyteller';

  const handleManualRulings = (event: ChangeEvent<HTMLInputElement>) =>
    setManualRulings(event.currentTarget.checked);

  const option = human && canStart && (
    <label className="flex min-w-0 items-center gap-3 text-sm">
      <Input
        type="checkbox"
        className="min-h-0 w-5 shrink-0"
        checked={manualRulings}
        onChange={handleManualRulings}
        disabled={disabled}
      />
      Разрешить ручные исключения Рассказчика
    </label>
  );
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
      onView(
        await change<GameView>(`/rooms/${room.room.id}/game/start`, 'POST', {
          ...body,
          ...(human && manualRulings ? { manualRulings: true } : {}),
        }),
      );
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

  const waitingPlayers = room.participants.filter(
    (participant) => participant.user.id !== room.storytellerId,
  );
  const ready =
    waitingPlayers.length >= 5 &&
    waitingPlayers.every((participant) => participant.ready && participant.seat !== undefined);

  if (compact) {
    if (!canStart) return null;
    if (players.length > 15 && room.room.mode === 'human_storyteller')
      return (
        <div className="grid gap-3">
          {option}
          <Dialog>
            <DialogTrigger
              render={<Button type="button" variant="default" disabled={disabled || !ready} />}
            >
              Подготовить состав
            </DialogTrigger>
            <DialogContent className="max-w-(--content-max-width)">
              <DialogHeader>
                <DialogTitle>Подготовить состав партии</DialogTitle>
                <DialogDescription>
                  Для 16–20 участников назначьте 5–15 обычных персонажей и роли Странников
                  остальным.
                </DialogDescription>
              </DialogHeader>
              <Setup
                view={preview}
                grimoire={grimoire}
                script={room.room.script}
                disabled={disabled}
                submitLabel="Сохранить состав и начать подготовку"
                send={handleStartWithAssignments}
              />
            </DialogContent>
          </Dialog>
        </div>
      );
    return (
      <div className="grid justify-items-start gap-3">
        {option}
        <Button type="button" variant="default" disabled={disabled || !ready} onClick={handleStart}>
          Начать игру
        </Button>
      </div>
    );
  }

  return (
    <div className={styles['game-panel']}>
      <Title as="h3" variant="subsection">
        Начало партии
      </Title>
      <Text>
        Все игроки получат случайные места на сервере, включая участников не в сети. Рассказчик не
        занимает игровое место.
      </Text>
      {option}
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
