import { Moon, Sun } from 'lucide-react';
import { GamePanel, gamePhaseLabel } from '@features/gameplay';
import type { GameView } from '@shared/api';
import { Button, Text, Title } from '@shared/ui';
import { modes, scripts } from '../../lib/constants';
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
  } = useLobbyContext();

  const handleBack = () => selectRoom('');

  const handleGameView = (view: GameView | null) => {
    if (locationRef.current.roomId === roomId) {
      gameEpochRef.current++;
      setGame(view);
    }
  };

  if (waiting) return <WaitingRoom />;
  const night = game?.phase === 'first_night' || game?.phase === 'night';

  return (
    <section className="grid min-w-0 gap-6" aria-labelledby="room-title" aria-busy={!room}>
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-(--border) pb-4 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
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
            <Text className="mb-0 text-sm text-muted-foreground">
              {scripts[room.room.script]} · {modes[room.room.mode]} ·{' '}
              {room.storytellerId === session.user.id
                ? 'Рассказчик'
                : game?.arbitration?.moderator
                  ? 'Игрок · модератор'
                  : 'Игрок'}
            </Text>
          )}
        </div>
        {game && (
          <Text className="m-0 flex items-center gap-2 text-link" role="status">
            {night ? (
              <Moon className="size-5 shrink-0" aria-hidden="true" />
            ) : (
              <Sun className="size-5 shrink-0" aria-hidden="true" />
            )}
            {gamePhaseLabel(game.phase, game.day)}
          </Text>
        )}
        <Button
          type="button"
          variant="ghost"
          className="sm:col-start-3 sm:justify-self-end"
          onClick={handleBack}
        >
          В каталог
        </Button>
      </header>
      {room ? (
        <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]">
          <GamePanel
            key={roomId}
            room={room}
            userId={session.user.id}
            view={game}
            disabled={blocked}
            error={error}
            action={action}
            change={change}
            onView={handleGameView}
          />
          <GameCommunication />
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
