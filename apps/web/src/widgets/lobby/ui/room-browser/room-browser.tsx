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
  const privateRooms =
    model?.myRooms.rooms.filter(
      (room) => room.private && room.state !== 'finished' && model.mine.includes(room.id),
    ) ?? [];
  const matchingRooms = (
    rooms || privateRooms.length ? [...(rooms?.rooms ?? []), ...privateRooms] : undefined
  )?.filter((room) =>
    room.name.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')),
  );
  const watchable = matchingRooms?.filter((room) => ['running', 'paused'].includes(room.state));
  const loadError = !rooms && error;

  const handleSignIn = () => router.push('/login');

  const handleRetry = () => void refetch();

  const handleTab = (value: unknown) => setTab(String(value));

  const handleSearch = (event: ChangeEvent<HTMLInputElement>) => setSearch(event.target.value);

  const renderStatus = (empty: string) => (
    <TableRow className="hover:bg-transparent">
      <TableCell colSpan={5} className="h-20 whitespace-normal">
        {loadError ? (
          <>
            <Text role="alert">Не удалось загрузить игры.</Text>
            <Button type="button" variant="outline" onClick={handleRetry}>
              Повторить
            </Button>
          </>
        ) : (
          <Text role="status" className="m-0 max-w-52 text-start sm:max-w-none sm:text-center">
            {rooms ? empty : 'Загружаем комнаты…'}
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
          {[
            { value: 'play', label: 'Игры', rooms: matchingRooms, empty: 'Игр пока нет.' },
            {
              value: 'watch',
              label: 'Партии для наблюдения',
              rooms: watchable,
              empty: 'Начатых партий не найдено.',
            },
          ].map((panel) => (
            <TabsContent key={panel.value} value={panel.value} className="space-y-4">
              <div className="rounded-lg border border-solid border-(--border)">
                <Table aria-label={panel.label} className="min-w-[42rem] table-fixed">
                  <TableHeader>
                    <TableRow>
                      <TableHead scope="col" className="w-[31%]">
                        Лобби и сценарий
                      </TableHead>
                      <TableHead scope="col" className="w-[10%]">
                        Игроки
                      </TableHead>
                      <TableHead scope="col" className="w-[17%]">
                        Ведение
                      </TableHead>
                      <TableHead scope="col" className="w-[17%]">
                        Состояние
                      </TableHead>
                      <TableHead scope="col" className="w-1/4">
                        Вход
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {panel.rooms?.length
                      ? panel.rooms.map((room) => (
                          <RoomCard
                            key={room.id}
                            r={room}
                            watch={panel.value === 'watch'}
                            onSignIn={handleSignIn}
                          />
                        ))
                      : renderStatus(
                          search.trim() ? 'По вашему запросу игр не найдено.' : panel.empty,
                        )}
                  </TableBody>
                </Table>
              </div>
              <Text role="status" className="text-sm text-muted-foreground">
                {panel.rooms ? `Найдено игр: ${panel.rooms.length}` : ''}
              </Text>
            </TabsContent>
          ))}
        </div>
      </Tabs>
    </section>
  );
};
