import { MessagesSquare } from 'lucide-react';
import { useEffect, useId } from 'react';
import { PublicHistory } from '@features/gameplay';
import { useClientState } from '@shared/model';
import { Tabs, TabsList, TabsTrigger, TabsContent, Text, Title } from '@shared/ui';
import { useLobbyContext } from '../../model/context';
import { Chat } from '../chat';
import { PrivateConversations } from './private-conversations';

export const GameCommunication = ({
  initialTab = 'public',
  playerScene = false,
}: {
  initialTab?: 'public' | 'private';
  playerScene?: boolean;
}) => {
  const {
    room,
    roomId,
    session,
    game,
    blocked,
    action,
    change,
    selectConversation,
    conversationId,
    conversations,
    connectionEpoch,
    messages,
    publicMessages,
  } = useLobbyContext();
  const [tab, setTab] = useClientState<string>(initialTab);
  const [seen, setSeen] = useClientState<Record<string, string>>({});
  const noticeId = useId();

  const devMode = !!room?.devMode;
  const activeTab = tab === 'history' && !devMode ? 'public' : tab;
  const label = devMode ? 'Общение и журнал' : 'Общение';
  const currentIncoming =
    activeTab === 'private' && conversationId
      ? messages?.messages.findLast((message) => message.sender.id !== session.user.id)?.id
      : undefined;

  useEffect(() => {
    if (!currentIncoming) return;
    setSeen((previous) =>
      previous[conversationId] === currentIncoming
        ? previous
        : { ...previous, [conversationId]: currentIncoming },
    );
  }, [conversationId, currentIncoming, setSeen]);

  const unread = new Set<string>();
  for (const { id, latestIncomingMessageId } of conversations.conversations) {
    if (
      latestIncomingMessageId &&
      seen[id] !== latestIncomingMessageId &&
      !(id === conversationId && currentIncoming === latestIncomingMessageId)
    ) {
      unread.add(id);
    }
  }
  const participantIds = new Set(room?.participants.map(({ user }) => user.id));
  const triggerClass = playerScene ? 'flex-none basis-auto px-1 text-sm' : 'basis-20 px-2 text-sm';

  const handleTab = (value: unknown) => {
    setTab(String(value));
    if (value !== 'private') selectConversation('');
  };

  return (
    <aside
      className={
        playerScene
          ? 'flex min-w-0 flex-col gap-3 rounded-xl border border-(--border) bg-card p-3 sm:p-4'
          : 'min-w-0 rounded-xl bg-card p-4 sm:p-6'
      }
      aria-label={label}
    >
      {playerScene && (
        <div className="flex items-center gap-2">
          <MessagesSquare className="size-4 shrink-0 text-link" aria-hidden="true" />
          <Title as="h3" variant="subsection" className="m-0 font-heading text-2xl">
            Общение
          </Title>
        </div>
      )}
      <Tabs
        value={activeTab}
        onValueChange={handleTab}
        className={playerScene ? 'flex-1' : undefined}
      >
        <TabsList variant="line" aria-label={label} className="w-full">
          <TabsTrigger className={triggerClass} value="public">
            Общий чат
          </TabsTrigger>
          <TabsTrigger
            className={triggerClass}
            value="private"
            aria-describedby={unread.size ? noticeId : undefined}
          >
            Личные
            {unread.size > 0 && (
              <span
                className="ms-1.5 inline-block size-2 rounded-full bg-destructive align-middle motion-safe:animate-pulse"
                aria-hidden="true"
              />
            )}
          </TabsTrigger>
          {devMode && (
            <TabsTrigger className={triggerClass} value="history">
              Журнал
            </TabsTrigger>
          )}
        </TabsList>
        <Text id={noticeId} role="status" className="sr-only">
          {unread.size ? 'Новые личные сообщения' : ''}
        </Text>
        <TabsContent value="public" className={playerScene ? 'flex flex-col' : undefined}>
          <Chat
            key={`${roomId}:public:${connectionEpoch}`}
            title="Общий чат"
            showTitle={false}
            gameLayout={{ roomId, participantIds }}
            list={publicMessages}
            disabled={blocked}
            path={`/rooms/${roomId}/messages`}
            action={action}
            change={change}
          />
        </TabsContent>
        <TabsContent value="private" className="flex flex-col">
          <PrivateConversations unread={unread} />
        </TabsContent>
        {devMode && (
          <TabsContent value="history">
            {game ? (
              <PublicHistory history={game.history} players={game.players} expanded />
            ) : (
              <Text>Журнал появится после начала партии.</Text>
            )}
          </TabsContent>
        )}
      </Tabs>
    </aside>
  );
};
