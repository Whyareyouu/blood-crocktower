import type { CSSProperties } from 'react';
import { Check, Moon, Skull, Sun } from 'lucide-react';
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
} from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import { gamePhaseLabel } from '../../lib/constants';
import { useDeadlineClock } from '../../program-storyteller';
import { CandidateRound, type CandidateVoteControls } from './candidate-round';
import { seatColor } from './seat-color';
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
  voted,
  nightTurnEnd,
  serverTime,
}: {
  player: GamePublicPlayer;
  count: number;
  voted: boolean;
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
              aria-label={`Место ${player.seat + 1}: ${player.name}. ${player.exiled ? 'Изгнан' : player.alive ? 'Жив' : 'Мёртв'}.${voted ? ' Проголосовал за текущего кандидата.' : ''} Открыть сведения`}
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
            {voted && (
              <span className="absolute end-0 top-0 grid size-6 place-items-center rounded-full border border-background bg-primary text-primary-foreground">
                <Check className="size-4" />
              </span>
            )}
            {inactive && (
              <span className="absolute end-0 bottom-0 grid size-7 place-items-center rounded-full border border-input bg-background">
                <Skull className="size-4!" />
              </span>
            )}
            <span
              className="absolute -start-2 -top-1 grid size-7 place-items-center rounded-full text-xs font-semibold tabular-nums text-(--seat-number-text)"
              style={{ backgroundColor: seatColor(player) }}
            >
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

export const GameTable = ({
  view,
  showPhase = true,
  voting,
}: {
  view: GameView;
  showPhase?: boolean;
  voting?: CandidateVoteControls;
}) => {
  const night = ['night', 'first_night'].includes(view.phase);
  const timer = view.arbitration?.timer;
  const nightTurn =
    night && timer?.kind === 'night_turn' && !view.arbitration?.paused ? timer : undefined;
  const nominees = view.nominees ?? [];
  const seats = Math.max(...view.players.map((player) => player.seat + 1), 1);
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
          {view.ballot && (!view.candidateVoting || view.ballot.kind === 'exile') && (
            <Text className="m-0 text-center">Сейчас: {name(view.ballot.nomineeId)}</Text>
          )}
          {night ? (
            <Text className="m-0 text-center" role="status">
              {view.nightTurnSeat
                ? `Ход игрока: №${view.nightTurnSeat}`
                : 'Город спит. Сведения о ночи появятся на рассвете.'}
            </Text>
          ) : nominees.length ? (
            <CandidateRound view={view} controls={voting} />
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
                  voted={!!view.ballot?.hands[player.id] && view.ballot.kind !== 'exile'}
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
      </div>
    </section>
  );
};
