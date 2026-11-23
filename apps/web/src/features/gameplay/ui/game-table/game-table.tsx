import type { CSSProperties } from 'react';
import { Check, Moon, Skull, Sun } from 'lucide-react';
import { roomPlayerAvatarUrl, type GamePublicPlayer, type GameView } from '@shared/api';
import { cn } from '@shared/lib/utils';
import { useClientState } from '@shared/model';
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
import { CandidateRound } from './candidate-round';
import { CandidateVote, type CandidateVoteControls } from './candidate-vote';
import { seatColor } from './seat-color';
import { VoteResults } from './vote-results';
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
  roomId,
  count,
  voted,
  scene,
  ownSeat,
  currentNominee,
  nightTurnEnd,
  serverTime,
  donation,
}: {
  player: GamePublicPlayer;
  roomId: string;
  count: number;
  voted: boolean;
  scene: boolean;
  ownSeat: boolean;
  currentNominee: boolean;
  nightTurnEnd?: string;
  serverTime?: string;
  donation?: Pick<CandidateVoteControls, 'disabled' | 'send'>;
}) => {
  const { roleName } = useRoleCatalog();
  const [open, setOpen] = useClientState(false);

  const angle = (player.seat / Math.max(count, 1)) * Math.PI * 2 - Math.PI / 2;
  const position = {
    '--seat-x': `${50 + 36 * Math.cos(angle)}%`,
    '--seat-y': `${50 + 40.5 * Math.sin(angle)}%`,
  } as CSSProperties;
  const avatarUrl = roomPlayerAvatarUrl(roomId, player.id);
  const inactive = !player.alive || player.exiled;
  const life = player.exiled ? 'Изгнан' : player.alive ? 'Жив' : 'Мёртв';
  const seatStatus = [
    ownSeat && 'Вы',
    currentNominee && 'Кандидат',
    donation && 'Нищий',
    inactive && life,
  ]
    .filter(Boolean)
    .join(' · ');

  const handleDonateVote = () =>
    donation?.send({ kind: 'donate_vote', targetId: player.id }, () => setOpen(false));

  return (
    <li
      style={position}
      className={cn(
        'min-w-0 text-center',
        count <= 12 &&
          (scene
            ? '@min-[33rem]:absolute @min-[33rem]:left-(--seat-x) @min-[33rem]:top-(--seat-y) @min-[33rem]:w-24 @min-[33rem]:-translate-x-1/2 @min-[33rem]:-translate-y-1/2'
            : '@min-[40rem]:absolute @min-[40rem]:left-(--seat-x) @min-[40rem]:top-(--seat-y) @min-[40rem]:w-26 @min-[40rem]:-translate-x-1/2 @min-[40rem]:-translate-y-1/2'),
      )}
    >
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          render={
            <Button
              variant="ghost"
              type="button"
              className="grid w-full justify-items-center gap-1 px-1 py-2 font-normal hover:bg-transparent hover:text-link"
              aria-label={`Место ${player.seat + 1}: ${player.name}. ${life}.${ownSeat ? ' Ваше место.' : ''}${currentNominee ? ' Текущий кандидат.' : ''}${voted ? ' Проголосовал за текущего кандидата.' : ''}${donation ? ' Нищий. Можно передать посмертный голос.' : ''} Открыть сведения`}
            />
          }
        >
          <span
            className={cn(
              'relative grid place-items-center',
              scene
                ? 'size-10 @min-[33rem]:size-13 @min-[43rem]:size-16'
                : 'size-13 @min-[40rem]:size-(--seat-portrait-size)',
            )}
            aria-hidden="true"
          >
            {nightTurnEnd && serverTime && (
              <NightTurnRing key={nightTurnEnd} expiresAt={nightTurnEnd} serverTime={serverTime} />
            )}
            <Avatar
              className={cn(
                'size-full border',
                inactive ? 'border-input opacity-60 grayscale' : 'border-link',
                ownSeat && !inactive && 'border-foreground',
                currentNominee && 'ring-2 ring-link ring-offset-2 ring-offset-card',
              )}
            >
              <AvatarImage src={avatarUrl} alt="" />
              <AvatarFallback>{player.name.slice(0, 1).toLocaleUpperCase('ru')}</AvatarFallback>
            </Avatar>
            {voted && (
              <span className="absolute end-0 top-0 grid size-6 place-items-center rounded-full border border-background bg-primary text-primary-foreground">
                <Check className="size-4" />
              </span>
            )}
            {inactive && (
              <span
                className={cn(
                  'absolute end-0 bottom-0 grid size-7 place-items-center rounded-full border border-input bg-background',
                  scene && 'size-5 @min-[40rem]:size-6',
                )}
              >
                <Skull className={scene ? 'size-3! @min-[40rem]:size-4!' : 'size-4!'} />
              </span>
            )}
            <span
              className={cn(
                'absolute -start-2 -top-1 grid size-7 place-items-center rounded-full text-xs font-semibold tabular-nums text-(--seat-number-text)',
                scene && '-start-1 size-5 @min-[40rem]:-start-2 @min-[40rem]:size-6',
              )}
              style={{ backgroundColor: seatColor(player) }}
            >
              {player.seat + 1}
            </span>
          </span>
          <span className="block max-w-full truncate text-xs" title={player.name}>
            {player.name}
          </span>
          {scene && seatStatus && (
            <span
              aria-hidden="true"
              className={cn(
                'text-xs whitespace-normal',
                currentNominee ? 'text-link' : 'text-muted-foreground',
              )}
            >
              {seatStatus}
            </span>
          )}
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{player.name}</DialogTitle>
            <DialogDescription>
              Место {player.seat + 1} · {life}
            </DialogDescription>
          </DialogHeader>
          {!player.alive && (
            <Text>
              {player.ghostVote ? 'Посмертный голос сохранён.' : 'Посмертный голос использован.'}
            </Text>
          )}
          {player.travelerRole && <Text>Странник: {roleName(player.travelerRole)}</Text>}
          {donation && (
            <Button
              type="button"
              variant="outline"
              disabled={donation.disabled}
              onClick={handleDonateVote}
            >
              Передать посмертный голос
            </Button>
          )}
        </DialogContent>
      </Dialog>
    </li>
  );
};

export const GameTable = ({
  view,
  roomId,
  showPhase = true,
  scene = false,
  voting,
  canDonateVote = false,
}: {
  view: GameView;
  roomId: string;
  showPhase?: boolean;
  scene?: boolean;
  voting?: CandidateVoteControls;
  canDonateVote?: boolean;
}) => {
  const night = ['night', 'first_night'].includes(view.phase);
  const timer = view.arbitration?.timer;
  const nightTurn =
    night && timer?.kind === 'night_turn' && !view.arbitration?.paused ? timer : undefined;
  const nominees = view.nominees ?? [];
  const seats = Math.max(...view.players.map((player) => player.seat + 1), 1);
  const ring = seats <= 12 && view.players.length > 0;
  const alive = view.players.filter((player) => player.alive && !player.exiled).length;
  const roundFinished = ['execution', 'dusk', 'night', 'dawn', 'finished'].includes(view.phase);
  const resultDay =
    view.phase === 'finished'
      ? view.history.findLast((event) => event.kind === 'ballot')?.day
      : view.phase === 'night' || view.phase === 'dawn'
        ? view.day - 1
        : view.day;
  const showResults =
    roundFinished &&
    resultDay !== undefined &&
    view.history.some((event) => event.kind === 'ballot' && event.day === resultDay);
  const activeNominee = scene && view.ballot?.kind !== 'exile' ? view.ballot?.nomineeId : undefined;

  const name = (id: string) => view.players.find((player) => player.id === id)?.name ?? 'Участник';

  return (
    <section
      className={cn(
        '@container relative min-w-0',
        scene &&
          'rounded-xl border border-(--border) bg-[radial-gradient(ellipse_at_center,var(--surface-selected),var(--surface)_75%)] px-3 py-4 sm:px-5',
      )}
      aria-label="Городская площадь"
      data-game-scene={scene || undefined}
    >
      <div
        className={cn(
          'relative grid gap-4',
          ring &&
            (scene
              ? 'mx-auto w-full max-w-196 @min-[33rem]:min-h-112 @min-[43rem]:min-h-(--game-field-height)'
              : '@min-[40rem]:min-h-154'),
          scene &&
            ring &&
            "before:pointer-events-none @min-[33rem]:before:absolute @min-[33rem]:before:inset-x-[14%] @min-[33rem]:before:inset-y-[14%] @min-[33rem]:before:rounded-[50%] @min-[33rem]:before:border @min-[33rem]:before:border-link/25 @min-[33rem]:before:content-['']",
        )}
      >
        <div
          className={cn(
            'grid gap-1',
            ring &&
              (scene
                ? '@min-[33rem]:absolute @min-[33rem]:-start-[clamp(0px,calc(50cqw-24.5rem),7rem)] @min-[33rem]:top-0'
                : '@min-[40rem]:absolute @min-[40rem]:start-0 @min-[40rem]:top-0'),
          )}
        >
          {scene && (
            <Title as="h4" variant="subtitle" className="m-0 font-heading text-2xl">
              Игровой стол
            </Title>
          )}
          <Text className="m-0 text-sm text-muted-foreground">
            {scene
              ? `Живы ${alive} из ${view.players.length}`
              : `Игроков за столом: ${view.players.length}`}
          </Text>
          {scene && night && showResults && view.nightTurnSeat && (
            <Text className="m-0 text-sm text-link" role="status">
              Ход игрока №{view.nightTurnSeat}
            </Text>
          )}
        </div>
        <Card
          role="region"
          aria-label="Состояние площади"
          className={cn(
            'grid gap-3 border-input p-3 sm:p-4',
            ring &&
              (scene
                ? '@min-[33rem]:absolute @min-[33rem]:left-1/2 @min-[33rem]:top-1/2 @min-[33rem]:w-[min(20rem,46%)] @min-[33rem]:-translate-x-1/2 @min-[33rem]:-translate-y-1/2'
                : '@min-[40rem]:absolute @min-[40rem]:left-1/2 @min-[40rem]:top-1/2 @min-[40rem]:w-[min(20rem,43%)] @min-[40rem]:-translate-x-1/2 @min-[40rem]:-translate-y-1/2'),
            scene && 'border-(--border)',
          )}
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
          {night && (!scene || !showResults) && (
            <Text className="m-0 text-center" role="status">
              {view.nightTurnSeat
                ? `Ход игрока: №${view.nightTurnSeat}`
                : 'Город спит. Сведения о ночи появятся на рассвете.'}
            </Text>
          )}
          {showResults && <VoteResults view={view} resultDay={resultDay} />}
          {!roundFinished && nominees.length > 0 && <CandidateRound view={view} />}
          {!scene && <CandidateVote view={view} controls={voting} />}
          {!night && !showResults && (roundFinished || !nominees.length) && (
            <Text className="m-0 text-center text-sm text-muted-foreground">
              {view.phase === 'finished'
                ? 'Партия завершена.'
                : view.phase === 'dawn'
                  ? 'Город просыпается.'
                  : roundFinished
                    ? 'В этот день голосования не было.'
                    : view.phase === 'nominations'
                      ? 'Номинантов пока нет.'
                      : 'Обсудите события с городом.'}
            </Text>
          )}
          {!scene && !showResults && (view.blockId || view.tied) && (
            <Text className="m-0 text-center text-sm">
              {view.tied
                ? 'Равенство голосов, казни пока нет.'
                : `Больше всего голосов: ${name(view.blockId ?? '')} · ${view.blockVotes}`}
            </Text>
          )}
        </Card>
        {view.players.length ? (
          <ol
            className={cn(
              'm-0 grid list-none grid-cols-3 gap-2 p-0 @min-[24rem]:grid-cols-4',
              scene && 'grid-cols-4 gap-1 @min-[20rem]:grid-cols-5',
              ring && (scene ? '@min-[33rem]:block' : '@min-[40rem]:block'),
            )}
            aria-label="Участники по местам"
          >
            {[...view.players]
              .sort((a, b) => a.seat - b.seat)
              .map((player) => (
                <GameSeat
                  key={player.id}
                  player={player}
                  roomId={roomId}
                  count={seats}
                  scene={scene}
                  ownSeat={scene && player.id === voting?.userId}
                  currentNominee={player.id === activeNominee}
                  donation={
                    canDonateVote && player.travelerRole === 'beggar' && !player.exiled
                      ? voting
                      : undefined
                  }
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
