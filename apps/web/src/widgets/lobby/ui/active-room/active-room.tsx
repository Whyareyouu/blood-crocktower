import { Moon, Sun, Wifi, WifiOff } from 'lucide-react';
import { useRef } from 'react';
import {
  GameManagement,
  GamePanel,
  ProgramClock,
  StorytellerClock,
  StorytellerPanel,
  gamePhaseLabel,
} from '@features/gameplay';
import type { GameView } from '@shared/api';
import { Button, Text, Title } from '@shared/ui';
import { scripts } from '../../lib/constants';
import { useLobbyContext } from '../../model/context';
import { WaitingRoom } from '../waiting-room/waiting-room';
import { GameCommunication } from '../game-communication/game-communication';

export const ActiveRoom = () => {
  const {
    room,
    heading,
    waiting,
    session,
    blocked,
    error,
    action,
    change,
    roomId,
    selectRoom,
    game,
    locationRef,
    gameEpochRef,
    setGame,
    handleReconnect,
    online,
    connection,
  } = useLobbyContext();
  const sidebar = useRef<HTMLDivElement>(null);

  const handleGameView = (view: GameView | null) => {
    if (locationRef.current.roomId === roomId) {
      gameEpochRef.current++;
      setGame(view);
    }
  };

  const handleBackToLobby = () => selectRoom('');

  if (waiting) return <WaitingRoom />;
  const commands = { disabled: blocked, action, change, onView: handleGameView };
  const paused = game?.recoveryPaused || game?.arbitration?.paused || game?.storytellerPaused;
  const storyteller =
    room?.room.mode === 'human_storyteller' && room.storytellerId === session.user.id;
  const showDesk = storyteller && !!game?.grimoire;
  const programTimer = game?.winner ? undefined : game?.arbitration?.timer;
  const storytellerTimer = !showDesk && game?.storytellerTimer;
  const phaseDetail =
    programTimer?.kind === 'discussion'
      ? 'Обсуждение'
      : programTimer?.kind === 'night_turn'
        ? 'Ваш ход'
        : undefined;
  const playerScene =
    !showDesk &&
    game?.players.some((player) => player.id === session.user.id) &&
    (game.phase !== 'finished' || !!game.winner);
  const phase = game?.phase ?? '';
  const night = ['first_night', 'night'].includes(phase);
  const daylight = [
    'dawn',
    'day',
    'nominations',
    'vote_preparation',
    'voting',
    'execution',
    'dusk',
  ].includes(phase);

  return (
    <section
      data-active-game
      className="grid min-w-0 gap-6"
      aria-labelledby="room-title"
      aria-busy={!room}
    >
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-b border-(--border) pb-5 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="min-w-0">
          <Title
            as="h2"
            variant="section"
            id="room-title"
            ref={heading}
            tabIndex={-1}
            className={`m-0 wrap-anywhere ${showDesk ? 'font-heading text-(length:--text-xl)' : playerScene ? 'font-heading text-(length:--text-game-title) leading-(--line-heading)' : ''}`}
          >
            {room?.room.name ?? 'Загружаем комнату…'}
          </Title>
          {room && (
            <Text className="mt-1 mb-0 text-xs text-muted-foreground">
              {scripts[room.room.script]} ·{' '}
              {room.storytellerId === session.user.id
                ? 'Вы — Рассказчик'
                : game?.arbitration?.moderator
                  ? 'Вы — игрок и модератор'
                  : room.room.mode === 'human_storyteller' &&
                      room.participants.some(
                        (p) => p.user.id === session.user.id && p.seat === undefined,
                      )
                    ? 'Вы — зритель'
                    : 'Вы — игрок'}
            </Text>
          )}
        </div>
        {game && (
          <div className="col-span-2 row-start-2 flex w-fit max-w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-(--border) bg-card p-1 lg:col-span-1 lg:col-start-2 lg:row-start-1 lg:justify-self-center">
            <Text
              className="m-0 flex min-h-11 min-w-0 items-center gap-2 px-2 text-sm"
              role="status"
            >
              {night && <Moon className="size-4 shrink-0 text-link" aria-hidden="true" />}
              {daylight && <Sun className="size-4 shrink-0 text-link" aria-hidden="true" />}
              <span>
                {game.interruptedReason ? 'Партия прервана' : gamePhaseLabel(phase, game.day)}
                {phaseDetail && <span className="text-muted-foreground"> · {phaseDetail}</span>}
                {paused && !programTimer && !storytellerTimer && ' · На паузе'}
              </span>
            </Text>
            {programTimer ? (
              <ProgramClock
                view={game}
                compact
                discussionVote={{ roomId, userId: session.user.id, connection: commands }}
              />
            ) : (
              storytellerTimer && (
                <div className="px-2">
                  <StorytellerClock timer={storytellerTimer} />
                </div>
              )
            )}
          </div>
        )}
        <div className="col-start-2 row-start-1 flex min-w-0 flex-wrap items-center justify-end gap-2 lg:col-start-3">
          {room && game && (!showDesk || room.canSkipDevPhases) && (
            <GameManagement
              key={roomId}
              room={room}
              userId={session.user.id}
              view={game}
              connection={commands}
              container={playerScene ? undefined : sidebar}
              error={error}
              onModeratorLeave={handleBackToLobby}
            />
          )}
          {game?.interruptedReason && (
            <Button type="button" variant="outline" onClick={handleBackToLobby}>
              В каталог
            </Button>
          )}
          {online ? (
            <div
              className="grid size-11 place-items-center rounded-lg border border-input"
              role="status"
              title={connection}
            >
              <Wifi className="size-4" aria-hidden="true" />
              <span className="sr-only">{connection}</span>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="icon"
              title={connection}
              aria-label={`${connection}. Повторить подключение`}
              onClick={handleReconnect}
            >
              <WifiOff className="size-4!" aria-hidden="true" />
            </Button>
          )}
        </div>
      </header>
      {game?.manualRulings && !showDesk && (
        <Text className="m-0 text-sm text-muted-foreground">
          В этой партии разрешены ручные исключения Рассказчика.
        </Text>
      )}
      {room && game && showDesk ? (
        <div ref={sidebar} className="min-w-0">
          <StorytellerPanel
            key={roomId}
            room={room}
            view={game}
            connection={commands}
            error={error}
            communication={<GameCommunication initialTab="private" />}
            publicArea={
              <GamePanel
                room={room}
                userId={session.user.id}
                view={game}
                error={error}
                connection={commands}
              />
            }
          />
        </div>
      ) : room && playerScene ? (
        <GamePanel
          key={roomId}
          room={room}
          userId={session.user.id}
          view={game}
          error={error}
          connection={commands}
          communication={<GameCommunication playerScene />}
        />
      ) : room ? (
        <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem] xl:gap-8">
          <GamePanel
            key={roomId}
            room={room}
            userId={session.user.id}
            view={game}
            error={error}
            connection={commands}
          />
          <div ref={sidebar} className="group relative min-w-0">
            <div className="group-has-[[data-slot=sheet-content]]:xl:hidden">
              <GameCommunication />
            </div>
          </div>
        </div>
      ) : (
        <div className="grid justify-items-start gap-3 rounded-xl bg-card p-6">
          <Text role="status">
            Ожидаем снимок комнаты. Если загрузка задерживается, повторите подключение.
          </Text>
          <Button type="button" variant="outline" onClick={handleReconnect}>
            Повторить подключение
          </Button>
        </div>
      )}
    </section>
  );
};
