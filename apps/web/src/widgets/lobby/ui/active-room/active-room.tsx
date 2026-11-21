import { Moon, Sun, Wifi, WifiOff } from 'lucide-react';
import { useRef } from 'react';
import { GameManagement, GamePanel, ProgramClock, gamePhaseLabel } from '@features/gameplay';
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

  if (waiting) return <WaitingRoom />;
  const commands = { disabled: blocked, action, change, onView: handleGameView };
  const paused = game?.recoveryPaused || game?.arbitration?.paused;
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
        {game && (
          <Text className="m-0 flex items-center gap-2 text-base" role="status">
            {night && <Moon className="size-5 shrink-0 text-link" aria-hidden="true" />}
            {daylight && <Sun className="size-5 shrink-0 text-link" aria-hidden="true" />}
            <span>
              {gamePhaseLabel(phase, game.day)}
              {paused && ' · На паузе'}
            </span>
          </Text>
        )}
        {game?.arbitration?.timer && (
          <div className="col-start-2 row-start-1 justify-self-center">
            <ProgramClock view={game} compact />
          </div>
        )}
        <div className="col-span-2 col-start-1 flex min-w-0 flex-wrap items-center justify-between gap-3 lg:col-span-1 lg:col-start-3 lg:row-start-1">
          <div className="min-w-0 flex-[1_1_14rem]">
            <Title
              as="h2"
              variant="section"
              id="room-title"
              ref={heading}
              tabIndex={-1}
              className="m-0 wrap-anywhere"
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
                    : 'Вы — игрок'}
              </Text>
            )}
          </div>
          <div className="ms-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-2">
            {room && game && (
              <GameManagement
                key={roomId}
                room={room}
                userId={session.user.id}
                view={game}
                connection={commands}
                container={sidebar}
                error={error}
              />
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
        </div>
      </header>
      {room ? (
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
