import {
  Title,
  Button,
  Input,
  Text,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@shared/ui';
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

  const renderStatus = (columns: number, loading: string, empty: string) => (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={columns} className="h-20 whitespace-normal">
        {loadError ? (
          <>
            <Text role="alert">Не удалось загрузить игры.</Text>
            <Button type="button" variant="outline" onClick={handleRetry}>
              Повторить
            </Button>
          </>
        ) : (
          <Text role="status" className="m-0 max-w-52 text-start sm:max-w-none sm:text-center">
            {rooms ? empty : loading}
          </Text>
        )}
      </TableCell>
    </TableRow>
  );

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
            <div className="rounded-lg border border-solid border-(--border)">
              <Table aria-label="Игры" className="min-w-[38rem]">
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Лобби и сценарий</TableHead>
                    <TableHead scope="col">Игроки</TableHead>
                    <TableHead scope="col">Ведение</TableHead>
                    <TableHead scope="col">Состояние</TableHead>
                    <TableHead scope="col">Вход</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {matchingRooms?.length
                    ? matchingRooms.map((room) => (
                        <RoomCard key={room.id} r={room} onSignIn={handleSignIn} />
                      ))
                    : renderStatus(
                        5,
                        'Загружаем комнаты…',
                        search.trim() ? 'По вашему запросу игр не найдено.' : 'Игр пока нет.',
                      )}
                </TableBody>
              </Table>
            </div>
            <Text role="status" className="text-sm text-muted-foreground">
              {matchingRooms ? `Найдено игр: ${matchingRooms.length}` : ''}
            </Text>
          </TabsContent>
          <TabsContent value="watch">
            <div className="rounded-lg border border-solid border-(--border)">
              <Table aria-label="Партии для наблюдения">
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Партия</TableHead>
                    <TableHead scope="col" className="text-end">
                      Наблюдение
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {watchable?.length
                    ? watchable.map((room) => (
                        <WatchRoomCard key={room.id} room={room} onSignIn={handleSignIn} />
                      ))
                    : renderStatus(2, 'Загружаем партии…', 'Начатых партий не найдено.')}
                </TableBody>
              </Table>
            </div>
          </TabsContent>
        </div>
      </Tabs>
    </section>
  );
};
