import { LockKeyhole, SlidersHorizontal } from 'lucide-react';
import type { RefObject } from 'react';
import type { GameView, RoomView } from '@shared/api';
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { ModeratorEndProposal } from '../../program-storyteller/ui/moderator-end-proposal';
import { ModeratorTimers } from '../../program-storyteller/ui/moderator-timers';

export const GameManagement = ({
  room,
  userId,
  view,
  connection,
  container,
  error,
  onModeratorLeave,
}: {
  room: RoomView;
  userId: string;
  view: GameView;
  connection: GameCommandConnection;
  container?: RefObject<HTMLDivElement | null>;
  error?: string;
  onModeratorLeave?: () => void;
}) => {
  if (view.phase === 'finished' && !view.winner) return null;
  const storyteller = room.room.mode === 'human_storyteller' && room.storytellerId === userId;
  const arbitration = room.room.mode === 'program_storyteller' ? view.arbitration : undefined;
  const programModerator = arbitration?.moderator && !view.winner ? arbitration : undefined;
  const pendingProposal = arbitration?.proposals.find(
    (proposal) => proposal.id && proposal.status === 'pending',
  );
  const canResume = view.recoveryPaused && programModerator && pendingProposal?.kind !== 'end_game';
  const canFinishDev =
    room.canSkipDevPhases && !view.winner && (!arbitration || !!programModerator);
  if (!programModerator && !canResume && !canFinishDev) {
    return null;
  }

  const { send, privateDisabled } = bindGameCommands(room.room.id, view, connection);
  const night = view.phase === 'first_night' || view.phase === 'night';
  const phase = gamePhaseLabel(view.phase, view.day);
  const devPhase =
    night || view.phase === 'dawn'
      ? 'night'
      : ['day', 'nominations', 'vote_preparation', 'voting', 'execution', 'dusk'].includes(
            view.phase,
          )
        ? 'day'
        : undefined;

  const handleResume = () => send({ kind: 'resume' });

  const handleSkipPhase = () => {
    if (devPhase) send({ kind: devPhase === 'night' ? 'dev_skip_night' : 'dev_skip_day' });
  };

  const handleFinishDev = () => send({ kind: 'dev_finish_game' });

  const handleModeratorLeave = () => send({ kind: 'moderator_leave' }, onModeratorLeave);

  return (
    <Sheet modal={container ? 'trap-focus' : true}>
      <SheetTrigger render={<Button type="button" variant="outline" className="text-sm" />}>
        <SlidersHorizontal aria-hidden="true" className="size-4!" />
        Управление
      </SheetTrigger>
      <SheetContent
        portalContainer={container}
        overlayClassName={container ? 'xl:hidden' : undefined}
        closeLabel="Закрыть управление"
        className={
          container
            ? 'xl:relative xl:max-h-[max(34rem,calc(100dvh-13rem))] xl:rounded-xl'
            : undefined
        }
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
          {view.phase === (view.candidateVoting ? 'day' : 'nominations') && (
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
        {canFinishDev && (
          <div className="grid gap-2">
            <Text className="m-0 text-xs text-muted-foreground">Режим разработки</Text>
            {devPhase && !view.deal?.turnId && (
              <Button
                type="button"
                variant="outline"
                disabled={connection.disabled}
                onClick={handleSkipPhase}
              >
                {devPhase === 'night'
                  ? 'Завершить ночь принудительно'
                  : 'Завершить день принудительно'}
              </Button>
            )}
            <Dialog>
              <DialogTrigger
                render={
                  <Button type="button" variant="destructive" disabled={connection.disabled} />
                }
              >
                Завершить партию принудительно
              </DialogTrigger>
              <DialogContent role="alertdialog" showCloseButton={false}>
                <DialogHeader className="pt-0 pe-0">
                  <DialogTitle>Завершить тестовую партию?</DialogTitle>
                  <DialogDescription>Партия завершится сразу, без победителя.</DialogDescription>
                </DialogHeader>
                {error && (
                  <Text role="alert" className="m-0 text-destructive">
                    {error}
                  </Text>
                )}
                <DialogFooter>
                  <DialogClose render={<Button type="button" variant="outline" />}>
                    Отмена
                  </DialogClose>
                  <Button
                    type="button"
                    variant="destructive"
                    disabled={connection.disabled}
                    onClick={handleFinishDev}
                  >
                    Завершить партию
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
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
            {programModerator.durations && (
              <ModeratorTimers
                key={`${programModerator.durations.discussionMinutes}/${programModerator.durations.nightTurnSeconds}`}
                durations={programModerator.durations}
                disabled={privateDisabled}
                send={send}
              />
            )}
            {view.phase !== 'role_deal' && !view.expansionContest && (
              <ModeratorProposal send={send} disabled={privateDisabled} />
            )}
            <ModeratorEndProposal send={send} disabled={connection.disabled || !!pendingProposal} />
            {onModeratorLeave && (
              <Dialog>
                <DialogTrigger
                  render={<Button type="button" variant="outline" disabled={connection.disabled} />}
                >
                  Выйти с передачей полномочий
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Выйти из партии?</DialogTitle>
                    <DialogDescription>
                      Полномочия перейдут другому игроку, подключённому к комнате. Вы сможете
                      вернуться на своё место.
                    </DialogDescription>
                  </DialogHeader>
                  {error && (
                    <Text role="alert" className="m-0 text-sm text-destructive">
                      {error}
                    </Text>
                  )}
                  <DialogFooter>
                    <DialogClose render={<Button type="button" variant="outline" />}>
                      Остаться
                    </DialogClose>
                    <Button
                      type="button"
                      disabled={connection.disabled}
                      onClick={handleModeratorLeave}
                    >
                      Передать и выйти
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};
