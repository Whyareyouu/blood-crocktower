import { Hourglass } from 'lucide-react';
import { useEffect } from 'react';
import { useClientState } from '@shared/model';
import { GamePanel } from '@features/gameplay';
import type { GameView } from '@shared/api';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogFooter,
  Text,
  Title,
} from '@shared/ui';
import { useLobbyContext } from '../../model/context';
import { useConversationReadMarkers } from '../../model/use-conversation-read-markers';
import { scripts, modes } from '../../lib/constants';
import { WaitingSeat } from './waiting-seat';
import { Chat } from '../chat';
import { ConversationTab } from '../conversation-tab';
import { ParticipantRow } from '../participant-row';

export const WaitingRoom = () => {
  const {
    room,
    heading,
    selectRoom,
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
    selectConversation,
    conversations,
    connectionEpoch,
    messages,
    publicMessages,
  } = useLobbyContext();

  const [inviteStatus, setInviteStatus] = useClientState('');
  useConversationReadMarkers(true);

  const handleCopyInvite = async () => {
    const invite = new URL('/login', window.location.origin);
    invite.searchParams.set('invite', roomId);
    try {
      await navigator.clipboard.writeText(invite.href);
      setInviteStatus('Ссылка скопирована. Передайте пароль отдельно.');
    } catch {
      setInviteStatus(invite.href);
    }
  };

  const handleBack = () => selectRoom('');

  const handleFillDevLobby = () =>
    void action(async () => {
      await change(`/rooms/${roomId}/dev/fill`, 'POST');
    });

  const handleReady = () => {
    if (me)
      void action(async () => {
        await change(`/rooms/${roomId}/ready`, 'PUT', { ready: !me.ready });
      });
  };

  const handleLeave = () =>
    void action(async () => {
      await change(`/rooms/${roomId}/members/me`, 'DELETE');
      setMine((list) => list.filter((id) => id !== roomId));
      selectRoom('');
    });

  const handleGameView = (view: GameView | null) => {
    if (locationRef.current.roomId === roomId) {
      gameEpochRef.current++;
      setGame(view);
    }
  };

  const handlePublicChat = () => selectConversation('');

  useEffect(() => {
    heading.current?.focus();
  }, [heading]);

  if (!room) return null;
  const players = room.participants.filter(
    (participant) => participant.user.id !== room.storytellerId,
  );
  const unseated = players.filter((participant) => participant.seat === undefined);
  const storyteller = room.participants.find(
    (participant) => participant.user.id === room.storytellerId,
  );

  return (
    <section aria-labelledby="room-title" className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <Title
            as="h1"
            variant="main"
            id="room-title"
            ref={heading}
            tabIndex={-1}
            className="my-2"
          >
            {room.room.name}
          </Title>
          <Text className="m-0 text-muted-foreground">
            {scripts[room.room.script]} · {modes[room.room.mode]}
          </Text>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {room.room.private && (
            <Button type="button" variant="outline" onClick={handleCopyInvite}>
              Скопировать приглашение
            </Button>
          )}
          <Button type="button" variant="outline" onClick={handleBack}>
            К списку игр
          </Button>
        </div>
      </div>
      {room.room.private && inviteStatus && (
        <Text role="status" className="m-0">
          {inviteStatus}
        </Text>
      )}
      <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <div className="@container flex min-w-0 flex-col rounded-xl bg-card p-4 md:p-6">
          <div className="flex flex-wrap justify-between gap-3 text-sm text-muted-foreground">
            <Text className="m-0 tabular-nums">
              Игроки: {players.length} / {room.room.capacity}
            </Text>
            <Text className="m-0 tabular-nums">
              Готовы: {players.filter((participant) => participant.ready).length} / {players.length}
            </Text>
          </div>
          <div
            className={`relative my-6 ${room.room.capacity <= 12 ? '@min-[40rem]:aspect-square' : ''}`}
          >
            <div
              className={`mb-6 text-center ${room.room.capacity <= 12 ? '@min-[40rem]:absolute @min-[40rem]:left-1/2 @min-[40rem]:top-1/2 @min-[40rem]:w-1/2 @min-[40rem]:-translate-x-1/2 @min-[40rem]:-translate-y-1/2' : ''}`}
            >
              <Hourglass
                className="mx-auto mb-3 size-8 text-link"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <Title as="h2">Ожидание игроков</Title>
              <Text className="text-sm text-muted-foreground">
                Когда все будут готовы, ведущий начнёт партию.
              </Text>
            </div>
            <ol
              className={`m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,5rem),1fr))] gap-3 p-0 ${room.room.capacity <= 12 ? '@min-[40rem]:block' : ''}`}
              aria-label="Места в лобби"
            >
              {Array.from({ length: room.room.capacity }, (_, index) => (
                <WaitingSeat
                  key={index}
                  index={index}
                  capacity={room.room.capacity}
                  participant={players.find((participant) => participant.seat === index)}
                />
              ))}
            </ol>
          </div>
          {!!unseated.length && (
            <div className="mb-4">
              <Title as="h3" variant="subsection">
                Выберите место
              </Title>
              <ul className="m-0 list-none space-y-4 p-0">
                {unseated.map((participant) => (
                  <ParticipantRow key={participant.user.id} p={participant} />
                ))}
              </ul>
            </div>
          )}
          {storyteller && (
            <details className="mb-4">
              <summary className="min-h-11 cursor-pointer py-2">
                Рассказчик: {storyteller.user.login}
              </summary>
              <ul className="m-0 list-none p-0">
                <ParticipantRow p={storyteller} />
              </ul>
            </details>
          )}
          <Text className="mb-4 text-xs text-muted-foreground">
            Изменение состава, мест или Рассказчика сбрасывает готовность. Сервер случайно
            распределит игровые места при старте.
          </Text>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-4 border-0 border-t border-solid border-(--border) pt-4">
            {room.canFillDevLobby && (
              <Button
                type="button"
                variant="outline"
                disabled={blocked}
                onClick={handleFillDevLobby}
              >
                Заполнить тестовыми игроками
              </Button>
            )}
            {me && room.storytellerId !== me.user.id && (
              <Button
                type="button"
                variant={me.ready ? 'outline' : 'default'}
                disabled={blocked || me.seat === undefined}
                onClick={handleReady}
              >
                {me.ready ? 'Не готов' : 'Готов'}
              </Button>
            )}
            <GamePanel
              compactWaiting
              key={roomId}
              room={room}
              userId={session.user.id}
              view={game}
              connection={{ disabled: blocked, action, change, onView: handleGameView }}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-4 rounded-xl bg-card p-4 md:p-6">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Выбор беседы">
            <Button
              type="button"
              variant={conversationId ? 'ghost' : 'secondary'}
              aria-pressed={!conversationId}
              onClick={handlePublicChat}
            >
              Общий чат
            </Button>
            {conversations.conversations.map((conversation) => (
              <ConversationTab key={conversation.id} c={conversation} />
            ))}
          </div>
          <Chat
            key={`${roomId}:${conversationId}:${connectionEpoch}`}
            showTitle={!!conversationId}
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
        </div>
      </div>
      <Dialog>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              disabled={blocked}
              className="justify-self-start"
            />
          }
        >
          {manager ? 'Закрыть комнату и выйти' : 'Покинуть комнату'}
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{manager ? 'Закрыть комнату?' : 'Покинуть комнату?'}</DialogTitle>
            <DialogDescription>
              {manager
                ? 'Лобби будет закрыто для всех участников. Это действие нельзя отменить.'
                : 'Ваше место освободится, а готовность участников сбросится.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>Остаться</DialogClose>
            <Button type="button" variant="destructive" disabled={blocked} onClick={handleLeave}>
              {manager ? 'Закрыть комнату и выйти' : 'Покинуть комнату'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};
