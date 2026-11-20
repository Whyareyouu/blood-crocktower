import styles from './style.module.css';
import { Title } from '@shared/ui';
import { GamePanel } from '@features/gameplay';
import type { GameView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { modes, scripts, states } from '../../lib/constants';
import { useLobbyContext } from '../../model/context';
import { Chat } from '../chat';
import { ConversationTab } from '../conversation-tab';
import { ParticipantRow } from '../participant-row';
import { WaitingRoom } from '../waiting-room/waiting-room';

export const ActiveRoom = () => {
  const {
    room,
    heading,
    selectRoom,
    waiting,
    session,
    manager,
    blocked,
    action,
    change,
    roomId,
    me,
    setMine,
    game,
    locationRef,
    gameEpochRef,
    setGame,
    conversationId,
    setConversationId,
    conversations,
    connectionEpoch,
    messages,
    publicMessages,
  } = useLobbyContext();

  const handleBackToRooms = () => {
    return selectRoom('');
  };

  const handleToggleReady = () => {
    if (!me) return;
    return void action(async () => {
      await change(`/rooms/${roomId}/ready`, 'PUT', { ready: !me.ready });
    });
  };

  const handleLeaveRoom = () => {
    return void action(async () => {
      await change(`/rooms/${roomId}/members/me`, 'DELETE');
      setMine((list) => list.filter((id) => id !== roomId));
      selectRoom('');
    });
  };

  const handleGameView = (view: GameView | null) => {
    if (locationRef.current.roomId === roomId) {
      gameEpochRef.current++;
      setGame(view);
    }
  };

  const handlePublicChat = () => {
    return setConversationId('');
  };

  if (waiting) return <WaitingRoom />;
  return (
    <section className={styles.elementsection} aria-labelledby="room-title" aria-busy={!room}>
      <div className={styles['toolbar']}>
        <Title as="h2" variant="section" id="room-title" ref={heading} tabIndex={-1}>
          {room?.room.name ?? 'Загружаем комнату…'}
        </Title>
        <Button onClick={handleBackToRooms}>К списку комнат</Button>
      </div>
      {room && (
        <>
          <Text>
            {scripts[room.room.script]} · {modes[room.room.mode]} · {states[room.room.state]}
          </Text>
          <Title as="h3" variant="subsection">
            Участники{waiting ? ' и рассадка ожидания' : ' комнаты'}
          </Title>
          <Text className={styles['field-help']}>
            {waiting
              ? 'Изменение состава, мест или Рассказчика сбрасывает готовность. При начале партии сервер назначит случайные места.'
              : 'Игровые места сохраняются при отключении. Личные беседы доступны во время партии.'}
          </Text>
          <ul className={styles['participants']}>
            {room.participants.map((p) => (
              <ParticipantRow key={p.user.id} p={p} />
            ))}
          </ul>
          <div className={styles['toolbar']}>
            {waiting && me && room.storytellerId !== me.user.id && (
              <Button disabled={blocked || me.seat === undefined} onClick={handleToggleReady}>
                {me.ready ? 'Снять готовность' : 'Я готов'}
              </Button>
            )}
            {waiting && (
              <Button disabled={blocked} onClick={handleLeaveRoom}>
                {manager ? 'Закрыть комнату и выйти' : 'Покинуть комнату'}
              </Button>
            )}
          </div>
          <GamePanel
            key={roomId}
            room={room}
            userId={session.user.id}
            view={game}
            disabled={blocked}
            action={action}
            change={change}
            onView={handleGameView}
          />

          {game?.players.some((player) => player.travelerRole === 'matron' && player.alive) && (
            <Text className={styles['field-help']}>
              Матрона ограничивает новые приватные разговоры ближайшими соседями по кругу. Ранее
              полученная история остаётся доступна; с Рассказчиком можно беседовать отдельно.
            </Text>
          )}
          <div className={styles['chat-tabs']} role="group" aria-label="Выбор беседы">
            <Button aria-pressed={!conversationId} onClick={handlePublicChat}>
              Общий чат
            </Button>
            {conversations.conversations.map((c) => (
              <ConversationTab key={c.id} c={c} />
            ))}
          </div>
          <Chat
            key={`${roomId}:${conversationId}:${connectionEpoch}`}
            title={conversationId ? 'Приватная беседа' : 'Общий чат'}
            list={conversationId ? messages : publicMessages}
            disabled={blocked}
            path={
              conversationId
                ? `/conversations/${conversationId}/messages`
                : `/rooms/${roomId}/messages`
            }
            action={action}
            change={change}
          />
        </>
      )}
    </section>
  );
};
