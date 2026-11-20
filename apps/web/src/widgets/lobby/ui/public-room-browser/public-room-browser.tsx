'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { api } from '@shared/api';
import type { RoomList } from '@shared/api';
import { Button, Text, Title } from '@shared/ui';
import { RoomCard } from '../room-card';

export const PublicRoomBrowser = () => {
  const router = useRouter();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['public', 'rooms'],
    queryFn: ({ signal }) => api<RoomList>('/rooms', { signal }),
    refetchInterval: 5000,
  });

  const handleSignIn = () => router.push('/login');

  const handleRetry = () => void refetch();

  return (
    <section aria-labelledby="rooms-title" className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Title as="h1" variant="main" id="rooms-title">
          Каталог игр
        </Title>
        <Button type="button" variant="default" onClick={handleSignIn}>
          Создать лобби
        </Button>
      </div>
      <Text className="m-0 text-muted-foreground">
        Выберите игру. Чтобы присоединиться, войдите в аккаунт.
      </Text>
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
        {isPending ? (
          <Text role="status">Загружаем комнаты…</Text>
        ) : error ? (
          <div className="py-6">
            <Text role="alert">Не удалось загрузить игры. Повторите попытку.</Text>
            <Button type="button" variant="outline" onClick={handleRetry}>
              Повторить
            </Button>
          </div>
        ) : data?.rooms.length === 0 ? (
          <Text role="status">Игр пока нет. Создайте своё лобби или вернитесь позже.</Text>
        ) : (
          <ul className="m-0 list-none p-0">
            {data?.rooms.map((room) => (
              <RoomCard key={room.id} r={room} onSignIn={handleSignIn} />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
