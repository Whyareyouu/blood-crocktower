import type { CSSProperties } from 'react';
import { Moon, Skull, Sun } from 'lucide-react';
import type { GamePublicPlayer, GameView } from '@shared/api';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Card,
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
import portraitOne from './portraits/01.webp';
import portraitTwo from './portraits/02.webp';
import portraitThree from './portraits/03.webp';
import portraitFour from './portraits/04.webp';
import portraitFive from './portraits/05.webp';
import portraitSix from './portraits/06.webp';
import portraitSeven from './portraits/07.webp';
import portraitEight from './portraits/08.webp';
import portraitNine from './portraits/09.webp';
import portraitTen from './portraits/10.webp';

const nightTurnSeconds = 15;
const portraits = [
  portraitOne,
  portraitTwo,
  portraitThree,
  portraitFour,
  portraitFive,
  portraitSix,
  portraitSeven,
  portraitEight,
  portraitNine,
  portraitTen,
];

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
    '--seat-x': `${50 + 36 * Math.cos(angle)}%`,
    '--seat-y': `${50 + 40.5 * Math.sin(angle)}%`,
  } as CSSProperties;
  const portrait = portraits[player.seat % portraits.length];
  const inactive = !player.alive || player.exiled;

  return (
    <li
      style={position}
      className={`min-w-0 text-center ${count <= 12 ? '@min-[40rem]:absolute @min-[40rem]:left-(--seat-x) @min-[40rem]:top-(--seat-y) @min-[40rem]:w-26 @min-[40rem]:-translate-x-1/2 @min-[40rem]:-translate-y-1/2' : ''}`}
    >
      <Dialog>
        <DialogTrigger
          render={
            <Button
              variant="ghost"
              type="button"
              className="grid w-full justify-items-center gap-1 px-1 py-2 font-normal hover:bg-transparent hover:text-link"
              aria-label={`Место ${player.seat + 1}: ${player.name}. ${player.exiled ? 'Изгнан' : player.alive ? 'Жив' : 'Мёртв'}. Открыть сведения`}
            />
          }
        >
          <span
            className="relative grid size-13 place-items-center @min-[40rem]:size-(--seat-portrait-size)"
            aria-hidden="true"
          >
            {nightTurnEnd && serverTime && (
              <NightTurnRing key={nightTurnEnd} expiresAt={nightTurnEnd} serverTime={serverTime} />
            )}
            <Avatar
              className={`size-full border ${inactive ? 'border-input opacity-60 grayscale' : 'border-link'}`}
            >
              {portrait && <AvatarImage src={portrait.src} alt="" />}
              <AvatarFallback>{player.name.slice(0, 1).toLocaleUpperCase('ru')}</AvatarFallback>
            </Avatar>
            {inactive && (
              <span className="absolute end-0 bottom-0 grid size-7 place-items-center rounded-full border border-input bg-background">
                <Skull className="size-4!" />
              </span>
            )}
            <span className="absolute -start-2 -top-1 grid size-7 place-items-center rounded-full border border-input bg-background text-xs tabular-nums">
              {player.seat + 1}
            </span>
          </span>
          <span className="block max-w-full truncate text-xs" title={player.name}>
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
  const gathering = view.phase === 'nominations' && !view.ballot;
  const ring = seats <= 12 && view.players.length > 0;

  const name = (id: string) => view.players.find((player) => player.id === id)?.name ?? 'Участник';

  return (
    <section className="@container min-w-0" aria-label="Городская площадь">
      <div className={`relative grid gap-4 ${ring ? '@min-[40rem]:min-h-154' : ''}`}>
        <Text
          className={`m-0 text-sm text-muted-foreground ${ring ? '@min-[40rem]:absolute @min-[40rem]:start-0 @min-[40rem]:top-0' : ''}`}
        >
          Игроков за столом: {view.players.length}
        </Text>
        {view.players.length ? (
          <ol
            className={`m-0 grid list-none grid-cols-3 gap-2 p-0 @min-[24rem]:grid-cols-4 ${ring ? '@min-[40rem]:block' : ''}`}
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
        <Card
          role="region"
          aria-label="Состояние площади"
          className={`grid gap-3 border-input p-4 sm:p-5 ${ring ? '@min-[40rem]:absolute @min-[40rem]:left-1/2 @min-[40rem]:top-1/2 @min-[40rem]:w-[min(20rem,40%)] @min-[40rem]:-translate-x-1/2 @min-[40rem]:-translate-y-1/2' : ''}`}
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
          {night ? (
            <Text className="m-0 text-center" role="status">
              {view.nightTurnSeat
                ? `Ход игрока: №${view.nightTurnSeat}`
                : 'Город спит. Сведения о ночи появятся на рассвете.'}
            </Text>
          ) : nominees.length ? (
            <>
              <div className="grid justify-items-center gap-1 pb-1">
                {!showPhase && (
                  <Text className="m-0 text-xs text-muted-foreground">День {view.day}</Text>
                )}
                <Title as="h3" variant="section" className="text-center">
                  Номинанты · {nominees.length}
                </Title>
              </div>
              <ol
                className="m-0 grid max-h-40 list-none gap-2 overflow-y-auto overscroll-contain p-0"
                aria-label="Номинанты по местам"
                tabIndex={nominees.length > 4 ? 0 : undefined}
              >
                {[...nominees]
                  .sort(
                    (a, b) =>
                      (view.players.find((p) => p.id === a.nomineeId)?.seat ?? 0) -
                      (view.players.find((p) => p.id === b.nomineeId)?.seat ?? 0),
                  )
                  .map((candidate) => (
                    <li
                      key={candidate.nomineeId}
                      className="flex min-w-0 items-center gap-2 rounded-md bg-secondary/40 pe-2 text-sm aria-[current=step]:bg-secondary"
                      aria-current={
                        view.ballot?.nomineeId === candidate.nomineeId ? 'step' : undefined
                      }
                    >
                      <Dialog>
                        <DialogTrigger
                          render={
                            <Button
                              type="button"
                              variant="ghost"
                              className="min-h-8.5 min-w-0 flex-1 justify-start gap-1 rounded-md px-3 py-1 text-start text-sm font-normal focus-visible:-outline-offset-2"
                              title={name(candidate.nomineeId)}
                            />
                          }
                        >
                          <span className="shrink-0 tabular-nums">
                            №
                            {(view.players.find((p) => p.id === candidate.nomineeId)?.seat ?? 0) +
                              1}{' '}
                            ·
                          </span>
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
                      {(candidate.completed || view.ballot?.nomineeId === candidate.nomineeId) && (
                        <span className="ms-auto shrink-0 tabular-nums">
                          {candidate.completed ? candidate.votes : '←'}
                        </span>
                      )}
                    </li>
                  ))}
              </ol>
              {gathering && (
                <Text className="m-0 pt-1 text-center text-xs text-muted-foreground">
                  Голосование ещё не началось
                </Text>
              )}
            </>
          ) : (
            <Text className="m-0 text-center text-sm text-muted-foreground">
              {view.phase === 'nominations'
                ? 'Номинантов пока нет.'
                : 'Обсудите события с городом.'}
            </Text>
          )}
          {(view.blockId || view.tied) && (
            <Text className="m-0 text-center text-sm">
              {view.tied
                ? 'Равенство голосов, казни пока нет.'
                : `Больше всего голосов: ${name(view.blockId ?? '')} · ${view.blockVotes}`}
            </Text>
          )}
        </Card>
      </div>
    </section>
  );
};
