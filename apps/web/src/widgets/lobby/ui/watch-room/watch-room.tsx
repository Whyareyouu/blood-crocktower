import { ChatMessage } from '../chat-message/chat-message';
import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { GameTable, PublicHistory } from '@features/gameplay';
import type { SpectatorView } from '@shared/api';
import { api } from '@shared/api';
import { useClientState } from '@shared/model';
import { Button, Text, Title, Tabs, TabsList, TabsTrigger, TabsContent } from '@shared/ui';
import { useLobbyContext } from '../../model/context';

export const WatchRoom = () => {
  const { watchRoomId, setWatchRoomId, session, action, change, selectRoom, busy } =
    useLobbyContext();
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
    if (window.location.hash.startsWith('#storyteller/'))
      window.history.replaceState(null, '', window.location.pathname);
    requestAnimationFrame(() => document.getElementById('rooms-title')?.focus());
  };

  const handleRetry = () => void refetch();

  const handlePause = () => setPaused((value) => !value);

  const handleAccept = () =>
    void action(async () => {
      await change(`/rooms/${watchRoomId}/game/commands`, 'POST', { kind: 'storyteller_accept' });
      setWatchRoomId('');
      selectRoom(watchRoomId);
    });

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
      {data?.game.interruptedReason && (
        <section className="grid gap-2 rounded-xl bg-card p-4" role="status">
          <Title as="h2" variant="section" className="m-0">
            Партия прервана
          </Title>
          <Text className="m-0 whitespace-pre-wrap wrap-anywhere">
            {data.game.interruptedReason}
          </Text>
        </section>
      )}
      {data?.storytellerInvitation && (
        <div className="grid justify-items-start gap-3 rounded-xl border border-(--border) bg-card p-4">
          <Title as="h2" variant="section" className="m-0">
            Вас пригласили вести партию
          </Title>
          <Text className="m-0">
            После принятия откроется закрытый Гримуар. Партия останется на паузе.
          </Text>
          <Button variant="default" type="button" onClick={handleAccept} disabled={busy}>
            Принять ведение
          </Button>
        </div>
      )}
      {data && (
        <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)]">
          <GameTable roomId={watchRoomId} view={data.game} avatarVersions={data.avatarVersions} />
          <aside className="min-w-0 rounded-xl bg-card p-4 sm:p-6">
            <Tabs key={String(!!data.devMode)} defaultValue="chat">
              <TabsList variant="line" aria-label="Публичное наблюдение">
                <TabsTrigger className="basis-20 px-2 text-sm" value="chat">
                  Общий чат
                </TabsTrigger>
                {data.devMode && (
                  <TabsTrigger className="basis-20 px-2 text-sm" value="history">
                    Журнал
                  </TabsTrigger>
                )}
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
                      <ChatMessage key={message.id} entry={message} />
                    ))
                  ) : (
                    <Text>Сообщений пока нет. Здесь появится публичное обсуждение.</Text>
                  )}
                </div>
              </TabsContent>
              {data.devMode && (
                <TabsContent value="history">
                  <PublicHistory history={data.game.history} players={data.game.players} expanded />
                </TabsContent>
              )}
            </Tabs>
          </aside>
        </div>
      )}
    </section>
  );
};
