import type { CSSProperties } from 'react';
import { Moon, Skull, Sun } from 'lucide-react';
import type { GamePublicPlayer, GameView } from '@shared/api';
import {
  Button,
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Text,
  Title,
} from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import { gamePhaseLabel } from '../../lib/constants';
import { useDeadlineClock } from '../../program-storyteller';
import styles from './night-turn-ring.module.css';

const nightTurnSeconds = 15;

const NightTurnRing = ({ expiresAt, serverTime }: { expiresAt: string; serverTime: string }) => {
  const remaining = useDeadlineClock(expiresAt, serverTime, true);

  const elapsed = Math.max(0, nightTurnSeconds - remaining);
  const progress = {
    '--night-turn-progress': `${(elapsed / nightTurnSeconds) * 100}%`,
  } as CSSProperties;

  return (
    <span
      aria-hidden="true"
      className={`pointer-events-none absolute -inset-1 rounded-full ${styles.ring}`}
      style={progress}
    />
  );
};

const GameSeat = ({
  player,
  count,
  nightTurnEnd,
  serverTime,
}: {
  player: GamePublicPlayer;
  count: number;
  nightTurnEnd?: string;
  serverTime?: string;
}) => {
  const { roleName } = useRoleCatalog();

  const angle = (player.seat / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
  const position = {
    '--seat-x': `${50 + 42 * Math.cos(angle)}%`,
    '--seat-y': `${50 + 42 * Math.sin(angle)}%`,
  } as CSSProperties;

  return (
    <li
      style={position}
      className={`min-w-0 text-center ${count <= 12 ? '@min-[40rem]:absolute @min-[40rem]:left-(--seat-x) @min-[40rem]:top-(--seat-y) @min-[40rem]:w-20 @min-[40rem]:-translate-x-1/2 @min-[40rem]:-translate-y-1/2' : ''}`}
    >
      <Dialog>
        <DialogTrigger
          render={
            <Button
              variant="ghost"
              type="button"
              className="grid w-full justify-items-center gap-2 px-1 py-2"
              aria-label={`Место ${player.seat + 1}: ${player.name}. ${player.exiled ? 'Изгнан' : player.alive ? 'Жив' : 'Мёртв'}. Открыть сведения`}
            />
          }
        >
          <span
            className={`relative grid size-12 place-items-center rounded-full border border-solid border-(--control-border) font-heading text-2xl ${player.alive ? 'bg-secondary' : 'bg-background text-muted-foreground'}`}
            aria-hidden="true"
          >
            {nightTurnEnd && serverTime && (
              <NightTurnRing key={nightTurnEnd} expiresAt={nightTurnEnd} serverTime={serverTime} />
            )}
            {player.alive ? (
              player.name.slice(0, 1).toLocaleUpperCase('ru')
            ) : (
              <Skull className="size-6" />
            )}
            <span
              className={`absolute grid place-items-center rounded-full bg-background font-sans text-xs tabular-nums ${nightTurnEnd ? '-start-3.5 -top-3.5 size-5' : '-start-2 -top-2 size-6'}`}
            >
              {player.seat + 1}
            </span>
          </span>
          <span className="block max-w-full truncate text-sm" title={player.name}>
            {player.name}
          </span>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{player.name}</DialogTitle>
            <DialogDescription>
              Место {player.seat + 1} · {player.exiled ? 'Изгнан' : player.alive ? 'Жив' : 'Мёртв'}
            </DialogDescription>
          </DialogHeader>
          {!player.alive && (
            <Text>
              {player.ghostVote ? 'Посмертный голос сохранён.' : 'Посмертный голос использован.'}
            </Text>
          )}
          {player.travelerRole && <Text>Странник: {roleName(player.travelerRole)}</Text>}
        </DialogContent>
      </Dialog>
    </li>
  );
};

export const GameTable = ({ view, showPhase = true }: { view: GameView; showPhase?: boolean }) => {
  const night = ['night', 'first_night'].includes(view.phase);
  const timer = view.arbitration?.timer;
  const nightTurn =
    night && timer?.kind === 'night_turn' && !view.arbitration?.paused ? timer : undefined;
  const nominees = view.nominees ?? [];
  const seats = Math.max(...view.players.map((player) => player.seat + 1), 1);

  const name = (id: string) => view.players.find((player) => player.id === id)?.name ?? 'Участник';

  return (
    <section
      className="@container min-w-0 rounded-xl bg-card p-4 sm:p-6"
      aria-label="Городская площадь"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Title as="h3" variant="subsection" className="sr-only">
          Городская площадь
        </Title>
        <Text className="m-0 text-sm text-muted-foreground">
          Живы {view.players.filter((player) => player.alive && !player.exiled).length} из{' '}
          {view.players.length}
        </Text>
      </div>
      <Text className="sr-only">
        Выберите место, чтобы прочитать полное имя и публичное состояние.
      </Text>
      <div className={`relative ${seats <= 12 ? '@min-[40rem]:aspect-[6/5]' : ''}`}>
        {view.players.length ? (
          <ol
            className={`m-0 grid list-none grid-cols-2 gap-3 p-0 @min-[24rem]:grid-cols-4 ${seats <= 12 ? '@min-[40rem]:block' : ''}`}
            aria-label="Участники по местам"
          >
            {[...view.players]
              .sort((a, b) => a.seat - b.seat)
              .map((player) => (
                <GameSeat
                  key={player.id}
                  player={player}
                  count={seats}
                  nightTurnEnd={player.id === nightTurn?.playerId ? nightTurn.expiresAt : undefined}
                  serverTime={
                    player.id === nightTurn?.playerId ? view.arbitration?.serverTime : undefined
                  }
                />
              ))}
          </ol>
        ) : (
          <Text role="status">Рассадка ещё не получена. Дождитесь обновления партии.</Text>
        )}
        <section
          className={`mt-6 grid min-w-0 grid-cols-1 gap-3 rounded-xl bg-background p-2 sm:p-4 ${seats <= 12 ? '@min-[40rem]:absolute @min-[40rem]:left-1/2 @min-[40rem]:top-1/2 @min-[40rem]:mt-0 @min-[40rem]:max-h-72 @min-[40rem]:w-72 @min-[40rem]:-translate-x-1/2 @min-[40rem]:-translate-y-1/2' : ''}`}
          aria-label="Состояние площади"
        >
          {showPhase && (
            <div className="flex items-center justify-center gap-2 text-link">
              {night ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
              <span>{gamePhaseLabel(view.phase, view.day)}</span>
            </div>
          )}
          {view.ballot && (
            <Text className="m-0 text-center">Сейчас: {name(view.ballot.nomineeId)}</Text>
          )}
          {nominees.length ? (
            <div
              className="min-h-0 max-h-40 overflow-y-auto overscroll-contain"
              role="region"
              tabIndex={0}
              aria-label="Номинанты по местам, список прокручивается"
            >
              <ol className="m-0 grid list-none gap-2 p-0">
                {[...nominees]
                  .sort(
                    (a, b) =>
                      (view.players.find((p) => p.id === a.nomineeId)?.seat ?? 0) -
                      (view.players.find((p) => p.id === b.nomineeId)?.seat ?? 0),
                  )
                  .map((candidate) => (
                    <li
                      key={candidate.nomineeId}
                      className="flex min-w-0 flex-wrap items-center gap-1 text-sm sm:gap-2"
                      aria-current={
                        view.ballot?.nomineeId === candidate.nomineeId ? 'step' : undefined
                      }
                    >
                      <span className="shrink-0 tabular-nums">
                        №{(view.players.find((p) => p.id === candidate.nomineeId)?.seat ?? 0) + 1}
                      </span>
                      <Dialog>
                        <DialogTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              className="min-w-11 flex-1 justify-start px-1 text-sm"
                              title={name(candidate.nomineeId)}
                            />
                          }
                        >
                          <span className="truncate">{name(candidate.nomineeId)}</span>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>{name(candidate.nomineeId)}</DialogTitle>
                            <DialogDescription>
                              Номинирует {name(candidate.nominatorId)}.{' '}
                              {candidate.completed
                                ? `Итог: ${candidate.votes}.`
                                : view.ballot?.nomineeId === candidate.nomineeId
                                  ? 'Открыто общее окно голосования.'
                                  : 'Окно голосования ещё не открыто.'}
                            </DialogDescription>
                          </DialogHeader>
                        </DialogContent>
                      </Dialog>
                      <span className="ms-auto shrink-0 tabular-nums">
                        {candidate.completed
                          ? candidate.votes
                          : view.ballot?.nomineeId === candidate.nomineeId
                            ? '←'
                            : '—'}
                      </span>
                    </li>
                  ))}
              </ol>
            </div>
          ) : (
            <Text className="m-0 text-center text-sm text-muted-foreground">
              {night
                ? 'Город спит. Сведения о ночи появятся на рассвете.'
                : view.phase === 'nominations'
                  ? 'Номинантов пока нет.'
                  : 'Обсудите события с городом.'}
            </Text>
          )}
          {view.blockId && (
            <Text className="m-0 text-center text-sm">
              Больше всего голосов: {name(view.blockId)} · {view.blockVotes}
              {view.tied ? ' · равенство, казни нет' : ''}
            </Text>
          )}
        </section>
      </div>
    </section>
  );
};
