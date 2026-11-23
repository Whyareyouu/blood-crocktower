import { alignmentName, useRoleCatalog } from '@entities/role';
import type { GamePlayer } from '@shared/api';
import { Text, Title } from '@shared/ui';

export const GrimoireSnapshot = ({ players }: { players: GamePlayer[] }) => {
  const { roleName } = useRoleCatalog();

  return (
    <section aria-label="Настоящие роли и эффекты" className="grid gap-4">
      <Title as="h4" variant="subtitle">
        Настоящие роли и эффекты
      </Title>
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))] gap-4 p-0">
        {players.map((player) => (
          <li
            key={player.id}
            className="min-w-0 rounded-lg border border-solid border-(--border) bg-background p-4"
          >
            <Text className="m-0 font-semibold">
              №{player.seat + 1} · {player.name}
            </Text>
            <Text className="mb-1 font-heading text-2xl">{roleName(player.role)}</Text>
            <Text className="m-0 text-sm">
              {alignmentName(player.alignment)} · {player.alive ? 'Жив' : 'Мёртв'}
            </Text>
            <Text className="text-sm text-muted-foreground">
              Показанная роль: {roleName(player.shownRole)}. Публично:{' '}
              {player.publicAlive ? 'жив' : 'мёртв'}.
            </Text>
            <ul className="m-0 ps-4 text-sm">
              {player.role === 'drunk' && <li>Пьян</li>}
              {player.poisoned && <li>Отравлен</li>}
              {player.protected && <li>Защищён</li>}
              {player.masterId && (
                <li>Хозяин: {players.find((p) => p.id === player.masterId)?.name}</li>
              )}
              {!player.ghostVote && <li>Посмертный голос использован</li>}
              {player.virginUsed && <li>Способность Девственницы использована</li>}
              {player.slayerUsed && <li>Выстрел использован</li>}
              {player.exiled && <li>Изгнан</li>}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
};
