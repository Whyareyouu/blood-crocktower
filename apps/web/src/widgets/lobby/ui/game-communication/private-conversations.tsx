import { ArrowLeft } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { roomPlayerAvatarUrl, type User } from '@shared/api';
import { Avatar, AvatarFallback, AvatarImage, Button, Text } from '@shared/ui';
import { useLobbyContext } from '../../model/context';
import { Chat } from '../chat';

const ContactAvatar = ({ user, roomId }: { user: User; roomId?: string }) => (
  <Avatar className="size-8 shrink-0 border border-(--border)" aria-hidden="true">
    {roomId && <AvatarImage src={roomPlayerAvatarUrl(roomId, user.id)} alt="" />}
    <AvatarFallback>{Array.from(user.login)[0]?.toLocaleUpperCase('ru')}</AvatarFallback>
  </Avatar>
);

const ContactButton = ({
  user,
  roomId,
  unread,
}: {
  user: User;
  roomId?: string;
  unread: boolean;
}) => {
  const { blocked, privateChat } = useLobbyContext();

  const handleOpen = () => void privateChat(user.id);

  return (
    <Button
      id={`chat-contact-${user.id}`}
      type="button"
      variant="ghost"
      disabled={blocked}
      className="w-full justify-start px-2 text-start focus-visible:-outline-offset-2"
      onClick={handleOpen}
    >
      <ContactAvatar user={user} roomId={roomId} />
      <span className="min-w-0 wrap-anywhere">{user.login}</span>
      {unread && (
        <>
          <span
            className="ms-auto size-2 shrink-0 rounded-full bg-destructive"
            aria-hidden="true"
          />
          <span className="sr-only">Новые сообщения</span>
        </>
      )}
    </Button>
  );
};

export const PrivateConversations = ({ unread }: { unread: ReadonlySet<string> }) => {
  const {
    room,
    roomId,
    session,
    game,
    conversations,
    conversationId,
    selectConversation,
    connectionEpoch,
    messages,
    blocked,
    action,
    change,
  } = useLobbyContext();
  const back = useRef<HTMLButtonElement>(null);

  const current = conversations.conversations.find(
    (conversation) => conversation.id === conversationId,
  );
  const recipient = current?.members.find((user) => user.id !== session.user.id);
  const recipientId = recipient?.id;
  const participants = (room?.participants ?? []).toSorted(
    (a, b) => (a.seat ?? Number.MAX_SAFE_INTEGER) - (b.seat ?? Number.MAX_SAFE_INTEGER),
  );
  const participantIds = new Set(participants.map((participant) => participant.user.id));
  const contacts = new Map(
    participants.map((participant) => [participant.user.id, participant.user]),
  );
  const unreadContacts = new Set<string>();
  for (const conversation of conversations.conversations) {
    for (const user of conversation.members) {
      if (!contacts.has(user.id)) contacts.set(user.id, user);
      if (unread.has(conversation.id)) unreadContacts.add(user.id);
    }
  }
  contacts.delete(session.user.id);

  useEffect(() => {
    if (recipientId) back.current?.focus({ preventScroll: true });
  }, [recipientId]);

  const handleBack = () => {
    selectConversation('');
    requestAnimationFrame(() => {
      if (recipient) document.getElementById(`chat-contact-${recipient.id}`)?.focus();
    });
  };

  if (recipient) {
    return (
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex min-w-0 items-center gap-2 border-b border-(--border) pb-2">
          <Button
            ref={back}
            type="button"
            variant="ghost"
            size="icon"
            aria-label="К списку игроков"
            onClick={handleBack}
          >
            <ArrowLeft aria-hidden="true" />
          </Button>
          <ContactAvatar
            user={recipient}
            roomId={participantIds.has(recipient.id) ? roomId : undefined}
          />
          <Text className="m-0 min-w-0 font-semibold wrap-anywhere">{recipient.login}</Text>
        </div>
        <Chat
          key={`${roomId}:${conversationId}:${connectionEpoch}`}
          title="Приватная беседа"
          showTitle={false}
          gameLayout={{ roomId, participantIds, hideEmpty: true }}
          list={messages}
          disabled={blocked}
          path={`/conversations/${conversationId}/messages`}
          action={action}
          change={change}
        />
      </div>
    );
  }

  return (
    <>
      {game?.players.some((player) => player.travelerRole === 'matron' && player.alive) && (
        <Text className="m-0 pb-2 text-sm">
          Матрона ограничивает новые разговоры соседями. Беседа с Рассказчиком остаётся доступна.
        </Text>
      )}
      {contacts.size ? (
        <ul
          className="m-0 grid max-h-96 list-none gap-1 overflow-y-auto overscroll-contain p-0"
          aria-label="Игроки для личной переписки"
        >
          {[...contacts.values()].map((user) => (
            <li key={user.id}>
              <ContactButton
                user={user}
                roomId={participantIds.has(user.id) ? roomId : undefined}
                unread={unreadContacts.has(user.id)}
              />
            </li>
          ))}
        </ul>
      ) : (
        <Text className="m-0 text-sm text-muted-foreground">Нет собеседников.</Text>
      )}
    </>
  );
};
