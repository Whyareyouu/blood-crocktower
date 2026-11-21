import { Wifi, WifiOff } from 'lucide-react';
import { useRef } from 'react';
import { GameManagement, GamePanel, gamePhaseLabel } from '@features/gameplay';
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
    selectRoom,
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

  const handleBack = () => selectRoom('');

  const handleGameView = (view: GameView | null) => {
    if (locationRef.current.roomId === roomId) {
      gameEpochRef.current++;
      setGame(view);
    }
  };

  if (waiting) return <WaitingRoom />;
  const commands = { disabled: blocked, action, change, onView: handleGameView };

  return (
    <section
      data-active-game
      className="grid min-w-0 gap-6"
      aria-labelledby="room-title"
      aria-busy={!room}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-(--border) pb-5">
        <div className="min-w-0">
          <Title
            as="h2"
            variant="section"
            id="room-title"
            ref={heading}
            tabIndex={-1}
            className="m-0"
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
        <div className="flex min-w-0 flex-wrap items-center gap-3 sm:ms-auto sm:justify-end">
          {game && (
            <Text className="m-0 text-base sm:me-5" role="status">
              {gamePhaseLabel(game.phase, game.day)}
            </Text>
          )}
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
      <div className="border-t border-dashed border-(--border) pt-2">
        <Button type="button" variant="ghost" className="text-sm" onClick={handleBack}>
          В каталог
        </Button>
      </div>
    </section>
  );
};
