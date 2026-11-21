import { LockKeyhole, SlidersHorizontal } from 'lucide-react';
import type { RefObject } from 'react';
import type { GameView, RoomView } from '@shared/api';
import {
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
  Text,
  Title,
} from '@shared/ui';
import { gamePhaseLabel } from '../../lib/constants';
import { bindGameCommands, type GameCommandConnection } from '../../model/game-commands';
import { ModeratorControls } from '../../program-storyteller/ui/moderator-controls';
import { ModeratorProposal } from '../../program-storyteller/ui/moderator-proposal';
import { StorytellerPanel } from '../storyteller-panel';

export const GameManagement = ({
  room,
  userId,
  view,
  connection,
  container,
  error,
}: {
  room: RoomView;
  userId: string;
  view: GameView;
  connection: GameCommandConnection;
  container: RefObject<HTMLDivElement | null>;
  error?: string;
}) => {
  const storyteller = room.room.mode === 'human_storyteller' && room.storytellerId === userId;
  const arbitration = room.room.mode === 'program_storyteller' ? view.arbitration : undefined;
  const programModerator =
    arbitration?.moderator && !view.winner && view.phase !== 'role_deal' ? arbitration : undefined;
  const canResume =
    view.recoveryPaused &&
    (storyteller || (room.room.mode === 'program_storyteller' && room.room.creator.id === userId));
  if (!programModerator && !canResume && !(storyteller && view.grimoire)) return null;

  const { send, privateDisabled, playDisabled } = bindGameCommands(room.room.id, view, connection);
  const night = view.phase === 'first_night' || view.phase === 'night';
  const phase = gamePhaseLabel(view.phase, view.day);
  const ballot = view.ballot;
  const devPhase =
    night || view.phase === 'dawn'
      ? 'night'
      : ['day', 'nominations', 'voting', 'execution', 'dusk'].includes(view.phase)
        ? 'day'
        : undefined;

  const name = (id?: string) => view.players.find((player) => player.id === id)?.name ?? '—';

  const handleResume = () => send({ kind: 'resume' });

  const handleCloseBallot = () => send({ kind: 'advance' });

  const handleCountVote = () => send({ kind: 'count_vote' });

  const handleSkipPhase = () => {
    if (devPhase) send({ kind: devPhase === 'night' ? 'dev_skip_night' : 'dev_skip_day' });
  };

  return (
    <Sheet modal="trap-focus">
      <SheetTrigger render={<Button type="button" variant="outline" className="text-sm" />}>
        <SlidersHorizontal aria-hidden="true" className="size-4!" />
        Управление
      </SheetTrigger>
      <SheetContent
        portalContainer={container}
        overlayClassName="xl:hidden"
        closeLabel="Закрыть управление"
        className="xl:relative xl:max-h-[max(34rem,calc(100dvh-13rem))] xl:rounded-xl"
      >
        <div className="relative grid gap-5">
          <div className="grid gap-1 pe-12">
            <Text className="m-0 text-xs text-muted-foreground">
              {storyteller ? 'Рассказчик' : 'Игрок + модератор'}
            </Text>
            <SheetTitle className="text-(length:--text-management-title)">
              Управление игрой
            </SheetTitle>
          </div>
          <SheetDescription className="text-xs">
            {storyteller
              ? 'Здесь доступны действия Рассказчика и закрытый Гримуар.'
              : 'Вы управляете ходом партии. Скрытые действия разрешает программа.'}
          </SheetDescription>
        </div>
        <section className="grid gap-2">
          <Text className="m-0 text-xs text-muted-foreground">Текущий этап</Text>
          <Title as="h3" variant="subtitle" className="m-0 font-sans text-base">
            {phase}
          </Title>
          {view.phase === 'nominations' && (
            <Text className="m-0 text-xs">
              Сбор номинаций открыт. Номинантов: {view.nominees?.length ?? 0}.
            </Text>
          )}
        </section>
        {error && (
          <Text role="alert" className="m-0 text-sm text-destructive">
            {error}
          </Text>
        )}
        {canResume && (
          <Button
            type="button"
            variant="default"
            disabled={connection.disabled}
            onClick={handleResume}
          >
            Продолжить восстановленную партию
          </Button>
        )}
        {room.canSkipDevPhases && devPhase && !view.winner && !view.deal?.turnId && (
          <div className="grid gap-2">
            <Text className="m-0 text-xs text-muted-foreground">Режим разработки</Text>
            <Button
              type="button"
              variant="outline"
              disabled={privateDisabled}
              onClick={handleSkipPhase}
            >
              {devPhase === 'night' ? 'Пропустить ночь' : 'Пропустить день'}
            </Button>
          </div>
        )}
        {programModerator && (
          <>
            <ModeratorControls
              disabled={privateDisabled}
              arbitration={programModerator}
              send={send}
              night={night}
              view={view}
            />
            <Text className="m-0 text-xs text-muted-foreground">
              <LockKeyhole className="inline size-3.5 align-text-bottom" aria-hidden="true" /> Чужие
              роли, ночные выборы и личные сообщения вам недоступны.
            </Text>
            <ModeratorProposal send={send} disabled={privateDisabled} />
          </>
        )}
        {storyteller && ballot && !view.winner && (
          <Button
            type="button"
            variant="default"
            disabled={playDisabled}
            onClick={
              view.candidateVoting && ballot.kind !== 'exile' ? handleCloseBallot : handleCountVote
            }
          >
            {view.candidateVoting && ballot.kind !== 'exile'
              ? 'Закрыть окно кандидата'
              : 'Подсчитать следующий голос'}
          </Button>
        )}
        {storyteller && view.grimoire && (
          <StorytellerPanel
            view={view}
            room={room}
            disabled={playDisabled}
            send={send}
            name={name}
            finished={!!view.winner}
            night={night}
          />
        )}
      </SheetContent>
    </Sheet>
  );
};
