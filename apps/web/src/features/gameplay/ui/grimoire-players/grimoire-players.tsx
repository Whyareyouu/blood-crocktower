import { LockKeyhole, Tag } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { alignmentName, useRoleCatalog } from '@entities/role';
import type { GameGrimoire } from '@shared/api';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
  Title,
} from '@shared/ui';
import { seatPortrait } from '../../lib/seat-portrait';
import { rulingDurations } from '../storyteller-panel/rulings';

const manualEffect = { poison: 'Отравление', drunk: 'Опьянение', protect: 'Защита' };

export const GrimoirePlayers = ({
  grimoire,
  selected,
  onSelect,
  action,
  children,
}: {
  grimoire: GameGrimoire;
  selected?: string;
  onSelect: (id: string) => void;
  action: ReactNode;
  children?: ReactNode;
}) => {
  const { roleName } = useRoleCatalog();

  const handlePlayer = (event: MouseEvent<HTMLButtonElement>) => {
    const id = event.currentTarget.dataset.player;
    if (id) onSelect(id);
  };

  return (
    <section
      className="grid min-w-0 rounded-xl border border-(--border) bg-card"
      aria-labelledby="grimoire-title"
    >
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-b border-(--border) px-4 py-3">
        <Title as="h3" variant="section" className="m-0 font-heading" id="grimoire-title">
          Закрытый Гримуар
        </Title>
        <Text className="m-0 flex items-center gap-2 text-xs text-muted-foreground">
          <LockKeyhole aria-hidden="true" className="size-4 shrink-0" /> Только Рассказчику
        </Text>
      </header>
      {children}
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-(--border) bg-secondary px-4 py-2">
        <Text className="m-0 text-sm text-muted-foreground">Действия с выбранным игроком</Text>
        {action}
      </div>
      <Table
        className="table-fixed border-collapse [&_td]:whitespace-normal [&_th]:whitespace-normal"
        aria-label="Персонажи и состояния"
      >
        <TableHeader>
          <TableRow className="border-(--border)">
            <TableHead scope="col" className="w-1/3 ps-3">
              Место
            </TableHead>
            <TableHead scope="col" className="w-2/5">
              Роль и сторона
            </TableHead>
            <TableHead scope="col">Состояние</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {grimoire.players.map((player) => {
            const status = [
              player.exiled ? 'Изгнан' : player.alive ? 'Жив' : 'Мёртв',
              player.alive !== player.publicAlive && 'Публичный статус изменится на рассвете',
              (player.drunk || player.role === 'drunk') && 'Пьян',
              player.poisoned && 'Отравлен',
              player.protected && 'Защищён',
              player.masterId &&
                `Хозяин: ${grimoire.players.find((member) => member.id === player.masterId)?.name ?? '—'}`,
              !player.ghostVote && 'Посмертный голос использован',
              player.virginUsed && 'Способность Девственницы использована',
              player.slayerUsed && 'Выстрел использован',
            ].filter(Boolean);
            const marker = grimoire.desk?.markers?.[player.id];
            const effects = grimoire.manualEffects?.filter(
              (effect) => effect.targetId === player.id,
            );

            return (
              <TableRow
                key={player.id}
                data-state={player.id === selected ? 'selected' : undefined}
                className="border-(--border) data-[state=selected]:bg-(--surface-selected)"
              >
                <TableCell className="ps-3 wrap-anywhere">
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-auto w-full justify-start gap-2 px-0 text-start text-sm leading-snug whitespace-normal wrap-anywhere"
                    onClick={handlePlayer}
                    data-player={player.id}
                    aria-label={`Решения для места №${player.seat + 1} · ${player.name}`}
                    disabled={player.exiled}
                  >
                    <Avatar className="hidden size-8 shrink-0 border border-link sm:inline-flex">
                      <AvatarImage src={seatPortrait(player.seat)?.src} alt="" />
                      <AvatarFallback>{player.name.slice(0, 1)}</AvatarFallback>
                    </Avatar>
                    <span>
                      №{player.seat + 1} · {player.name}
                    </span>
                  </Button>
                </TableCell>
                <TableCell className="wrap-anywhere">
                  <strong>{roleName(player.role)}</strong>
                  <Text className="m-0 text-xs text-muted-foreground">
                    {alignmentName(player.alignment)}
                    {player.shownRole !== player.role &&
                      ` · Показан персонаж «${roleName(player.shownRole)}»`}
                  </Text>
                </TableCell>
                <TableCell className="wrap-anywhere">
                  <ul className="m-0 grid list-none gap-1 p-0 text-xs">
                    {status.map((value) => (
                      <li key={String(value)}>{value}</li>
                    ))}
                    {effects?.map((effect) => (
                      <li className="text-link" key={effect.kind}>
                        {manualEffect[effect.kind as keyof typeof manualEffect] ?? effect.kind}
                        {' · '}
                        {rulingDurations[
                          effect.until as keyof typeof rulingDurations
                        ]?.toLowerCase()}
                      </li>
                    ))}
                    {marker && (
                      <li className="flex min-w-0 items-start gap-1">
                        <Tag aria-hidden="true" className="mt-1 size-3 shrink-0" />
                        <span>{marker}</span>
                      </li>
                    )}
                  </ul>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {(!!grimoire.bluffs?.length || grimoire.redHerring) && (
        <footer className="grid gap-1 border-t border-(--border) px-4 py-3">
          {!!grimoire.bluffs?.length && (
            <Text className="m-0 text-sm text-muted-foreground">
              Блефы Демона · {grimoire.bluffs.map(roleName).join(', ')}
            </Text>
          )}
          {grimoire.redHerring && (
            <Text className="m-0 text-sm text-muted-foreground">
              Ложная цель Гадалки ·{' '}
              {grimoire.players.find((player) => player.id === grimoire.redHerring)?.name ?? '—'}
            </Text>
          )}
        </footer>
      )}
    </section>
  );
};
