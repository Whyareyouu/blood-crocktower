import type { GameNominee, GamePublicPlayer, GameView } from '@shared/api';
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
  Progress,
  Text,
} from '@shared/ui';
import type { Send } from '../../model/types';
import { useDeadlineClock } from '../../program-storyteller';
import { seatColor } from './seat-color';

export type CandidateVoteControls = { userId: string; disabled: boolean; send: Send };

const Candidate = ({
  player,
  nomination,
  nominator,
  active,
  secret,
}: {
  player: GamePublicPlayer;
  nomination: GameNominee;
  nominator?: GamePublicPlayer;
  active: boolean;
  secret: boolean;
}) => (
  <li className="min-w-0">
    <Popover>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="border-transparent p-0 aria-[current=step]:border-link"
            aria-label={`Номинант №${player.seat + 1} · ${player.name}`}
            aria-current={active ? 'step' : undefined}
          />
        }
      >
        <span
          className="grid size-8 place-items-center rounded-(--radius-6) font-semibold tabular-nums text-(--seat-number-text)"
          style={{ backgroundColor: seatColor(player) }}
        >
          {player.seat + 1}
        </span>
      </PopoverTrigger>
      <PopoverContent>
        <PopoverTitle className="font-medium">
          №{player.seat + 1} · {player.name}
        </PopoverTitle>
        {nominator && (
          <Text className="m-0 wrap-anywhere">Номинировал игрок {nominator.name}.</Text>
        )}
        {nomination.completed && (
          <Text className="m-0">
            {secret ? 'Голоса скрыты' : `Голосов за казнь · ${nomination.votes}`}
          </Text>
        )}
      </PopoverContent>
    </Popover>
  </li>
);

export const CandidateRound = ({
  view,
  controls,
}: {
  view: GameView;
  controls?: CandidateVoteControls;
}) => {
  const timer = view.voteTimer;
  const expiresAt = timer?.expiresAt;
  const remaining = useDeadlineClock(expiresAt, timer?.serverTime, !!expiresAt, 0.25);

  const preparing = view.phase === 'vote_preparation';
  const active = view.ballot?.kind !== 'exile' ? view.ballot?.nomineeId : undefined;
  const byId = new Map(view.players.map((player) => [player.id, player]));
  const nominee = active ? byId.get(active) : undefined;
  const player = controls && byId.get(controls.userId);
  const banshee = view.self?.bansheeActivated;
  const votedFor =
    view.voteTargetId && (!banshee || view.voteTargetId === active)
      ? byId.get(view.voteTargetId)
      : undefined;
  const noGhostVote =
    !player?.alive &&
    !player?.ghostVote &&
    !banshee &&
    !view.players.some((p) => p.travelerRole === 'voudon' && p.alive && !p.exiled);
  const nominations = new Map(view.nominees?.map((item) => [item.nomineeId, item]));
  const candidates = view.players
    .filter((p) => nominations.has(p.id))
    .sort((a, b) => a.seat - b.seat);
  const clockLabel = preparing ? 'До начала голосования' : 'До конца голосования за кандидата';

  const handleVote = () => {
    if (active) controls?.send({ kind: 'vote', targetId: active, yes: true });
  };

  return (
    <div className="grid min-w-0 gap-2 text-center">
      {timer && (
        <div className="grid gap-1">
          <Text className="m-0 text-sm wrap-anywhere" role="status">
            {!expiresAt
              ? 'Голосование на паузе'
              : preparing
                ? 'До начала голосования'
                : nominee && `Голосуем за №${nominee.seat + 1} · ${nominee.name}`}
          </Text>
          {expiresAt && (
            <div className="flex items-center gap-2">
              <Progress
                max={timer.durationSeconds}
                value={Math.min(timer.durationSeconds, remaining)}
                aria-label={clockLabel}
              />
              <span
                className="min-w-8 shrink-0 text-xs tabular-nums text-muted-foreground"
                aria-hidden="true"
              >
                {Math.min(timer.durationSeconds, Math.ceil(remaining))} с
              </span>
            </div>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-x-2">
        <Text className="m-0 text-xs text-muted-foreground">Выставленные кандидатуры</Text>
        <ol
          className="m-0 flex max-h-36 max-w-full list-none flex-wrap justify-center gap-1 overflow-y-auto overscroll-contain p-1"
          aria-label="Номинанты по местам"
        >
          {candidates.map((candidate) => {
            const nomination = nominations.get(candidate.id);
            if (!nomination) return null;
            return (
              <Candidate
                secret={!!view.secretVoting}
                key={candidate.id}
                player={candidate}
                nomination={nomination}
                nominator={byId.get(nomination.nominatorId)}
                active={active === candidate.id}
              />
            );
          })}
        </ol>
      </div>
      {nominee && player && !player.exiled && !view.winner && (
        <Button
          type="button"
          variant="default"
          className="justify-self-center"
          aria-label={`Проголосовать за казнь игрока №${nominee.seat + 1} · ${nominee.name}`}
          disabled={controls.disabled || !expiresAt || remaining === 0 || !!votedFor || noGhostVote}
          onClick={handleVote}
        >
          Проголосовать
        </Button>
      )}
      {(votedFor || (nominee && player && noGhostVote)) && (
        <Text role="status" className="m-0 text-xs wrap-anywhere text-muted-foreground">
          {votedFor
            ? `Ваш голос за №${votedFor.seat + 1} · ${votedFor.name}`
            : 'Посмертный голос уже использован.'}
        </Text>
      )}
    </div>
  );
};
