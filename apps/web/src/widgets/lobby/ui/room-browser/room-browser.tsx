import { Title, Button, Input, Text, Tabs, TabsList, TabsTrigger, TabsContent } from '@shared/ui';
import { useContext } from 'react';
import type { ChangeEvent } from 'react';
import { Plus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@shared/api';
import type { RoomList } from '@shared/api';
import { useClientState } from '@shared/model';
import { LobbyContext } from '../../model/context';
import { WatchRoomCard } from '../watch-room/watch-room';
import { RoomCard } from '../room-card';
import { CreateRoom } from '../create-room/create-room';

export const RoomBrowser = () => {
  const model = useContext(LobbyContext);
  const router = useRouter();
  const { data, error, refetch } = useQuery({
    queryKey: ['public', 'rooms'],
    queryFn: ({ signal }) => api<RoomList>('/rooms', { signal }),
    enabled: !model?.rooms || !model.online,
    refetchInterval: 5000,
  });
  const [tab, setTab] = useClientState('play');
  const [search, setSearch] = useClientState('');

  const rooms = (model?.online ? model.rooms : (data ?? model?.rooms)) ?? data;
  const matchingRooms = rooms?.rooms.filter((room) =>
    room.name.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')),
  );
  const watchable = matchingRooms?.filter((room) => ['running', 'paused'].includes(room.state));
  const loadError = !rooms && error;

  const handleSignIn = () => router.push('/login');

  const handleRetry = () => void refetch();

  const handleTab = (value: unknown) => setTab(String(value));

  const handleSearch = (event: ChangeEvent<HTMLInputElement>) => setSearch(event.target.value);

  return (
    <section aria-labelledby="rooms-title" className="grid gap-6">
      <Title as="h1" variant="main" id="rooms-title" className="sr-only" tabIndex={-1}>
        Игры
      </Title>
      <Tabs value={tab} onValueChange={handleTab}>
        <TabsList
          className="pb-0 [&>[data-slot=tabs-trigger]]:relative [&>[data-slot=tabs-trigger]]:border-b-0 [&>[data-slot=tabs-trigger]]:pb-4 [&>[data-active]]:after:pointer-events-none [&>[data-active]]:after:absolute [&>[data-active]]:after:inset-x-4 [&>[data-active]]:after:bottom-0 [&>[data-active]]:after:h-2 [&>[data-active]]:after:rounded-t-full [&>[data-active]]:after:bg-ring"
          variant="line"
          aria-label="Режим каталога"
        >
          <TabsTrigger value="play" className="flex-none basis-auto font-heading text-2xl">
            Играть
          </TabsTrigger>
          <TabsTrigger value="watch" className="flex-none basis-auto font-heading text-2xl">
            Смотреть
          </TabsTrigger>
        </TabsList>
        <div className="space-y-4 rounded-xl border border-solid border-(--border) bg-card p-4 md:p-6">
          <div className="flex flex-wrap items-center gap-3">
            <Input
              type="search"
              className="min-w-0 flex-1 basis-28"
              aria-label="Поиск игр"
              value={search}
              onChange={handleSearch}
              placeholder="Найти игру..."
              maxLength={80}
            />
            {model ? (
              <CreateRoom />
            ) : (
              <Button type="button" variant="default" onClick={handleSignIn}>
                <Plus aria-hidden="true" />
                Создать лобби
              </Button>
            )}
          </div>
          <TabsContent value="play" className="space-y-4">
            <div className="min-h-28 rounded-lg border border-solid border-(--border) px-4 py-2 md:px-6">
              <div
                className="hidden grid-cols-[minmax(0,2.1fr)_minmax(0,.65fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.1fr)] gap-4 py-4 text-sm text-muted-foreground lg:grid"
                aria-hidden="true"
              >
                <span>Лобби и сценарий</span>
                <span>Игроки</span>
                <span>Ведение</span>
                <span>Состояние</span>
                <span>Вход</span>
              </div>
              {loadError ? (
                <div className="py-4">
                  <Text role="alert">Не удалось загрузить игры.</Text>
                  <Button type="button" variant="outline" onClick={handleRetry}>
                    Повторить
                  </Button>
                </div>
              ) : !rooms ? (
                <Text role="status">Загружаем комнаты…</Text>
              ) : matchingRooms?.length === 0 ? (
                <Text role="status" className="py-4 text-center">
                  {search.trim() ? 'По вашему запросу игр не найдено.' : 'Игр пока нет.'}
                </Text>
              ) : (
                <ul className="m-0 list-none p-0">
                  {matchingRooms?.map((room) => (
                    <RoomCard key={room.id} r={room} onSignIn={handleSignIn} />
                  ))}
                </ul>
              )}
            </div>
            <Text role="status" className="text-sm text-muted-foreground">
              {matchingRooms ? `Найдено игр: ${matchingRooms.length}` : ''}
            </Text>
          </TabsContent>
          <TabsContent value="watch">
            <div className="min-h-28 rounded-lg border border-solid border-(--border) px-4 py-2 md:px-6">
              {loadError ? (
                <div className="py-4">
                  <Text role="alert">Не удалось загрузить партии.</Text>
                  <Button type="button" variant="outline" onClick={handleRetry}>
                    Повторить
                  </Button>
                </div>
              ) : !rooms ? (
                <Text role="status">Загружаем партии…</Text>
              ) : watchable?.length ? (
                <ul className="m-0 list-none p-0">
                  {watchable.map((room) => (
                    <WatchRoomCard key={room.id} room={room} onSignIn={handleSignIn} />
                  ))}
                </ul>
              ) : (
                <Text>Начатых партий не найдено.</Text>
              )}
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </section>
  );
};
