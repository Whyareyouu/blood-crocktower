import type { SubmitEvent } from 'react';
import { PublicHistory } from '@features/gameplay';
import { useClientState } from '@shared/model';
import { Button, Form, Select, Tabs, TabsList, TabsTrigger, TabsContent, Text } from '@shared/ui';
import { useLobbyContext } from '../../model/context';
import { Chat } from '../chat';
import { ConversationTab } from '../conversation-tab';

export const GameCommunication = () => {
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
  const [tab, setTab] = useClientState('public');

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
    <aside className="min-w-0 rounded-xl bg-card p-4 sm:p-6" aria-label="Общение и журнал">
      <Tabs value={tab} onValueChange={handleTab}>
        <TabsList variant="line" aria-label="Общение и журнал" className="w-full">
          <TabsTrigger className="basis-20 px-2 text-sm" value="public">
            Общий чат
          </TabsTrigger>
          <TabsTrigger className="basis-20 px-2 text-sm" value="private">
            Личные
          </TabsTrigger>
          <TabsTrigger className="basis-20 px-2 text-sm" value="history">
            Журнал
          </TabsTrigger>
        </TabsList>
        <TabsContent value="public">
          <Chat
            key={`${roomId}:public:${connectionEpoch}`}
            title="Общий чат"
            list={publicMessages}
            disabled={blocked}
            path={`/rooms/${roomId}/messages`}
            action={action}
            change={change}
          />
        </TabsContent>
        <TabsContent value="private" className="space-y-4">
          <Text className="text-sm text-muted-foreground">
            Доступны только ваши беседы. Рассказчик не получает чужую переписку.
          </Text>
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
          {conversationId ? (
            <Chat
              key={`${roomId}:${conversationId}:${connectionEpoch}`}
              title="Приватная беседа"
              list={messages}
              disabled={blocked}
              path={`/conversations/${conversationId}/messages`}
              action={action}
              change={change}
            />
          ) : (
            <Text>Выберите участника или сохранённую беседу.</Text>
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
