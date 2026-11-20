import { useContext, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GameTable, PublicHistory } from '@features/gameplay';
import type { RoomSummary, SpectatorView } from '@shared/api';
import { api } from '@shared/api';
import { useClientState } from '@shared/model';
import {
  Button,
  Text,
  Title,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  TableCell,
  TableRow,
} from '@shared/ui';
import { LobbyContext, useLobbyContext } from '../../model/context';
import { scripts, modes } from '../../lib/constants';

export const WatchRoomCard = ({ room, onSignIn }: { room: RoomSummary; onSignIn: () => void }) => {
  const model = useContext(LobbyContext);

  const handleWatch = () => {
    if (!model) return onSignIn();
    model.setWatchRoomId(room.id);
  };

  return (
    <TableRow>
      <TableCell className="min-w-44 whitespace-normal">
        <Title as="h2" variant="subsection" className="m-0">
          {room.name}
        </Title>
        <Text className="mb-0 text-sm text-muted-foreground">
          {scripts[room.script]} · {modes[room.mode]} · Игроков: {room.playerCount}
        </Text>
      </TableCell>
      <TableCell className="text-end">
        <Button type="button" variant="outline" onClick={handleWatch}>
          Смотреть партию
        </Button>
      </TableCell>
    </TableRow>
  );
};

export const WatchRoom = () => {
  const { watchRoomId, setWatchRoomId, session } = useLobbyContext();
  const [paused, setPaused] = useClientState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const { data, error, isPending, isFetching, refetch } = useQuery({
    queryKey: ['lobby', session.user.id, 'watch', watchRoomId],
    queryFn: ({ signal }) => api<SpectatorView>(`/rooms/${watchRoomId}/watch`, { signal }),
    refetchInterval: paused ? false : 3000,
    retry: 1,
  });
  useEffect(() => title.current?.focus(), []);

  const handleBack = () => {
    setWatchRoomId('');
    requestAnimationFrame(() => document.getElementById('rooms-title')?.focus());
  };

  const handleRetry = () => void refetch();

  const handlePause = () => setPaused((value) => !value);

  return (
    <section className="grid gap-6" aria-labelledby="spectator-title">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <Title as="h1" variant="section" id="spectator-title" ref={title} tabIndex={-1}>
            {data?.room.name ?? 'Наблюдение за партией'}
          </Title>
          <Text className="text-sm text-muted-foreground">
            Вы зритель · Только публичные сведения · Обновление каждые 3 секунды
          </Text>
        </div>
        <Button type="button" variant="ghost" onClick={handleBack}>
          В каталог
        </Button>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <Text className="m-0 text-sm" role="status">
          {paused
            ? 'Обновление приостановлено. Показан последний снимок.'
            : error
              ? 'Не удалось обновить партию. Проверьте соединение и повторите запрос.'
              : isPending
                ? 'Загружаем публичную партию…'
                : 'Публичный снимок получен.'}
        </Text>
        <Button type="button" variant="outline" disabled={isFetching} onClick={handleRetry}>
          Обновить сейчас
        </Button>
        <Button type="button" variant="ghost" aria-pressed={paused} onClick={handlePause}>
          {paused ? 'Продолжить обновление' : 'Приостановить обновление'}
        </Button>
      </div>
      {data?.room.state === 'paused' && (
        <Text role="status">Партия на технической паузе. Дождитесь решения ведущего.</Text>
      )}
      {data && (
        <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]">
          <GameTable view={data.game} />
          <aside className="min-w-0 rounded-xl bg-card p-4 sm:p-6">
            <Tabs defaultValue="chat">
              <TabsList variant="line" aria-label="Публичное наблюдение">
                <TabsTrigger className="basis-20 px-2 text-sm" value="chat">
                  Общий чат
                </TabsTrigger>
                <TabsTrigger className="basis-20 px-2 text-sm" value="history">
                  Журнал
                </TabsTrigger>
              </TabsList>
              <TabsContent value="chat">
                <Text className="text-sm text-muted-foreground">
                  Последние 50 сообщений. Зрители читают общий чат и не отправляют сообщения
                  игрокам.
                </Text>
                <div
                  className="max-h-96 overflow-y-auto overscroll-contain"
                  tabIndex={0}
                  role="region"
                  aria-label="Публичные сообщения"
                >
                  {data.messages.messages.length ? (
                    data.messages.messages.map((message) => (
                      <article key={message.id}>
                        <Text className="mb-1 text-sm text-muted-foreground">
                          <strong>{message.sender.login}</strong> ·{' '}
                          <time dateTime={message.sentAt}>
                            {new Date(message.sentAt).toLocaleTimeString('ru', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </time>
                        </Text>
                        <Text className="mt-0 whitespace-pre-wrap">{message.text}</Text>
                      </article>
                    ))
                  ) : (
                    <Text>Сообщений пока нет. Здесь появится публичное обсуждение.</Text>
                  )}
                </div>
              </TabsContent>
              <TabsContent value="history">
                <PublicHistory history={data.game.history} players={data.game.players} expanded />
              </TabsContent>
            </Tabs>
          </aside>
        </div>
      )}
    </section>
  );
};
