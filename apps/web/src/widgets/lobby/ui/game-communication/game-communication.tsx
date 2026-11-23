import { LockKeyhole, MessagesSquare } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { PublicHistory } from '@features/gameplay';
import { useClientState } from '@shared/model';
import {
  Button,
  Form,
  Select,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Text,
  Title,
} from '@shared/ui';
import { useLobbyContext } from '../../model/context';
import { Chat } from '../chat';
import { ConversationTab } from '../conversation-tab';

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
    privateChat,
    conversationId,
    setConversationId,
    conversations,
    connectionEpoch,
    messages,
    publicMessages,
  } = useLobbyContext();
  const [tab, setTab] = useClientState<string>(initialTab);

  const layout = playerScene
    ? { roomId, playerIds: new Set(game?.players.map((player) => player.id)) }
    : undefined;
  const triggerClass = playerScene ? 'flex-none basis-auto px-1 text-sm' : 'basis-20 px-2 text-sm';
  const recipient = conversations.conversations
    .find((conversation) => conversation.id === conversationId)
    ?.members.filter((member) => member.id !== session.user.id)
    .map((member) => member.login)
    .join(', ');

  const handleTab = (value: unknown) => {
    setTab(String(value));
    if (value === 'public') setConversationId('');
  };

  const handlePrivate = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = String(new FormData(event.currentTarget).get('recipient') ?? '');
    if (target) void privateChat(target);
  };

  return (
    <aside
      className={
        playerScene
          ? 'flex min-w-0 flex-col gap-3 rounded-xl border border-(--border) bg-card p-3 sm:p-4'
          : 'min-w-0 rounded-xl bg-card p-4 sm:p-6'
      }
      aria-label="Общение и журнал"
    >
      {playerScene && (
        <div className="flex items-center gap-2">
          <MessagesSquare className="size-4 shrink-0 text-link" aria-hidden="true" />
          <Title as="h3" variant="subsection" className="m-0 font-heading text-2xl">
            Общение
          </Title>
        </div>
      )}
      <Tabs value={tab} onValueChange={handleTab} className={playerScene ? 'flex-1' : undefined}>
        <TabsList variant="line" aria-label="Общение и журнал" className="w-full">
          <TabsTrigger className={triggerClass} value="public">
            Общий чат
          </TabsTrigger>
          <TabsTrigger className={triggerClass} value="private">
            Личные
          </TabsTrigger>
          <TabsTrigger className={triggerClass} value="history">
            Журнал
          </TabsTrigger>
        </TabsList>
        <TabsContent value="public" className={playerScene ? 'flex flex-col' : undefined}>
          <Chat
            key={`${roomId}:public:${connectionEpoch}`}
            title="Общий чат"
            showTitle={false}
            gameLayout={layout && { ...layout, audience: 'Сообщение в общий чат' }}
            list={publicMessages}
            disabled={blocked}
            path={`/rooms/${roomId}/messages`}
            action={action}
            change={change}
          />
        </TabsContent>
        <TabsContent value="private" className="space-y-4">
          {game?.players.some((player) => player.travelerRole === 'matron' && player.alive) && (
            <Text className="text-sm">
              Матрона ограничивает новые разговоры соседями. Беседа с Рассказчиком остаётся
              доступна.
            </Text>
          )}
          <Form onSubmit={handlePrivate} className="grid gap-3">
            <label className="grid gap-2">
              С кем поговорить
              <Select name="recipient" required disabled={blocked} defaultValue="">
                <option value="">Выберите участника</option>
                {room?.participants
                  .filter((p) => p.user.id !== session.user.id)
                  .map((p) => (
                    <option key={p.user.id} value={p.user.id}>
                      {p.user.login}
                    </option>
                  ))}
              </Select>
            </label>
            <Button type="submit" variant="outline" disabled={blocked}>
              Открыть беседу
            </Button>
          </Form>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Ваши беседы">
            {conversations.conversations.map((conversation) => (
              <ConversationTab key={conversation.id} c={conversation} />
            ))}
          </div>
          {conversationId && (
            <div className="grid min-w-0 gap-2">
              {playerScene && recipient && (
                <Text className="m-0 flex items-baseline gap-2 text-sm wrap-anywhere text-link">
                  <LockKeyhole className="size-4 shrink-0 self-center" aria-hidden="true" />
                  Личная беседа с {recipient}
                </Text>
              )}
              <Chat
                key={`${roomId}:${conversationId}:${connectionEpoch}`}
                title="Приватная беседа"
                showTitle={!playerScene}
                gameLayout={
                  layout && {
                    ...layout,
                    audience: recipient ? `Личное сообщение для ${recipient}` : 'Личное сообщение',
                  }
                }
                list={messages}
                disabled={blocked}
                path={`/conversations/${conversationId}/messages`}
                action={action}
                change={change}
              />
            </div>
          )}
        </TabsContent>
        <TabsContent value="history">
          {game ? (
            <PublicHistory history={game.history} players={game.players} expanded />
          ) : (
            <Text>Журнал появится после начала партии.</Text>
          )}
        </TabsContent>
      </Tabs>
    </aside>
  );
};
