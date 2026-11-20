import {
  Title,
  Button,
  Input,
  Select,
  Text,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from '@shared/ui';
import type { ChangeEvent } from 'react';
import { useClientState } from '@shared/model';
import { modes, scripts, states } from '../../lib/constants';
import { useLobbyContext } from '../../model/context';
import { WatchRoomCard } from '../watch-room/watch-room';
import { RoomCard } from '../room-card';
import { CreateRoom } from '../create-room/create-room';

export const RoomBrowser = () => {
  const {
    search,
    setSearch,
    script,
    setScript,
    mode,
    setMode,
    state,
    setState,
    available,
    setAvailable,
    onlyMine,
    setOnlyMine,
    rooms,
    filtered,
  } = useLobbyContext();
  const [tab, setTab] = useClientState('play');

  const handleTab = (value: unknown) => setTab(String(value));

  const handleSearch = (event: ChangeEvent<HTMLInputElement>) => setSearch(event.target.value);

  const handleScript = (event: ChangeEvent<HTMLSelectElement>) => setScript(event.target.value);

  const handleMode = (event: ChangeEvent<HTMLSelectElement>) => setMode(event.target.value);

  const handleState = (event: ChangeEvent<HTMLSelectElement>) => setState(event.target.value);

  const handleAvailable = (event: ChangeEvent<HTMLInputElement>) =>
    setAvailable(event.target.checked);

  const handleOnlyMine = (event: ChangeEvent<HTMLInputElement>) =>
    setOnlyMine(event.target.checked);

  const handleReset = () => {
    setSearch('');
    setScript('');
    setMode('');
    setState('');
    setAvailable(false);
    setOnlyMine(false);
  };

  return (
    <section aria-labelledby="rooms-title" className="grid gap-6">
      <Title as="h1" variant="main" id="rooms-title" className="sr-only" tabIndex={-1}>
        Каталог игр
      </Title>
      <Tabs value={tab} onValueChange={handleTab}>
        <TabsList variant="line" aria-label="Режим каталога">
          <TabsTrigger value="play" className="font-heading text-2xl">
            Играть
          </TabsTrigger>
          <TabsTrigger value="watch" className="font-heading text-2xl">
            Смотреть
          </TabsTrigger>
        </TabsList>
        <TabsContent value="play" className="space-y-6">
          <div className="flex flex-wrap items-end gap-4">
            <label className="grid min-w-0 grow gap-2">
              Поиск игр
              <Input
                value={search}
                onChange={handleSearch}
                placeholder="Вечер во Вранском Лесу"
                maxLength={80}
              />
            </label>
            <CreateRoom />
          </div>
          <details className="rounded-lg border border-solid border-(--border) px-4 py-2">
            <summary className="min-h-11 cursor-pointer py-2 text-muted-foreground">
              Фильтры игр
            </summary>
            <div className="grid gap-4 py-4 md:grid-cols-3">
              <label className="grid gap-2">
                Сценарий
                <Select value={script} onChange={handleScript}>
                  <option value="">Все сценарии</option>
                  {Object.entries(scripts).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="grid gap-2">
                Ведение
                <Select value={mode} onChange={handleMode}>
                  <option value="">Любое</option>
                  {Object.entries(modes).map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="grid gap-2">
                Состояние
                <Select value={state} onChange={handleState}>
                  <option value="">Все действующие</option>
                  {Object.entries(states)
                    .filter(([id]) => id !== 'finished')
                    .map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                </Select>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-6 pb-3">
              <label className="flex min-h-11 items-center gap-3">
                <Input
                  className="inline-block min-h-0 w-5"
                  type="checkbox"
                  checked={available}
                  onChange={handleAvailable}
                />
                Есть места
              </label>
              <label className="flex min-h-11 items-center gap-3">
                <Input
                  className="inline-block min-h-0 w-5"
                  type="checkbox"
                  checked={onlyMine}
                  onChange={handleOnlyMine}
                />
                Мои комнаты
              </label>
              <Button type="button" variant="ghost" onClick={handleReset}>
                Сбросить фильтры
              </Button>
            </div>
          </details>
          <div className="rounded-xl bg-card px-4 py-2 md:px-6">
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
            {rooms === null ? (
              <Text role="status">Загружаем комнаты…</Text>
            ) : filtered?.length === 0 ? (
              <div className="py-8 text-center">
                <Title as="h2">Игр пока не найдено</Title>
                <Text className="text-muted-foreground">
                  Измените фильтры или создайте своё лобби.
                </Text>
                <Button type="button" variant="outline" onClick={handleReset}>
                  Сбросить фильтры
                </Button>
              </div>
            ) : (
              <ul className="m-0 list-none p-0">
                {filtered?.map((room) => (
                  <RoomCard key={room.id} r={room} />
                ))}
              </ul>
            )}
          </div>
          <Text role="status" className="text-sm text-muted-foreground">
            {filtered ? `Найдено игр: ${filtered.length}` : ''}
          </Text>
        </TabsContent>
        <TabsContent value="watch">
          <div className="rounded-xl bg-card p-6">
            <Title as="h2">Наблюдение за партиями</Title>
            <Text className="text-sm text-muted-foreground">
              Зрителям доступны круг участников, общий чат и публичный журнал. Скрытые роли и личные
              беседы остаются закрытыми.
            </Text>
            {rooms === null ? (
              <Text role="status">Загружаем партии…</Text>
            ) : rooms.rooms.some((room) => ['running', 'paused'].includes(room.state)) ? (
              <ul className="m-0 list-none p-0">
                {rooms.rooms
                  .filter((room) => ['running', 'paused'].includes(room.state))
                  .map((room) => (
                    <WatchRoomCard key={room.id} room={room} />
                  ))}
              </ul>
            ) : (
              <Text>
                Сейчас нет начатых партий. Вернитесь позже или присоединитесь к ожидающему лобби во
                вкладке «Играть».
              </Text>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </section>
  );
};
