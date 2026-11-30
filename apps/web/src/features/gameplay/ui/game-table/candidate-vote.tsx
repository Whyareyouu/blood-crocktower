import { Timer, Vote } from 'lucide-react';
import type { GameView } from '@shared/api';
import { cn } from '@shared/lib/utils';
import { Button, Progress, Text } from '@shared/ui';
import type { Send } from '../../model/types';
import { useDeadlineClock } from '../../program-storyteller';

export type CandidateVoteControls = { userId: string; disabled: boolean; send: Send };

export const CandidateVote = ({
  view,
  controls,
  hud = false,
}: {
  view: GameView;
  controls?: CandidateVoteControls;
  hud?: boolean;
}) => {
  const timer = view.voteTimer;
  const expiresAt = timer?.expiresAt;
  const remaining = useDeadlineClock(expiresAt, timer?.serverTime, !!expiresAt, 0.25);

  if (!timer) return null;
  const active = view.ballot?.kind !== 'exile' ? view.ballot?.nomineeId : undefined;
  const nominee = view.players.find((player) => player.id === active);
  const player = view.players.find((player) => player.id === controls?.userId);
  const preparing = view.phase === 'vote_preparation';
  const voted = !!active && view.voteTargetId === active;
  const noGhostVote =
    player &&
    !player.alive &&
    !player.ghostVote &&
    !view.self?.bansheeActivated &&
    !view.players.some((p) => p.travelerRole === 'voudon' && p.alive && !p.exiled);
  const clockLabel = preparing ? 'До начала голосования' : 'До конца голосования за кандидата';

  const handleVote = () => {
    if (active) controls?.send({ kind: 'vote', targetId: active, yes: true });
  };

  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-2',
        hud && 'sm:flex-row sm:flex-wrap sm:items-center',
      )}
    >
      <div className="grid min-w-0 gap-1">
        <Text className="m-0 text-sm wrap-anywhere text-link" role="status">
          {!expiresAt
            ? 'Голосование на паузе'
            : preparing
              ? clockLabel
              : nominee && `Голосуем за №${nominee.seat + 1} · ${nominee.name}`}
        </Text>
        {expiresAt && (
          <div className="flex items-center gap-2">
            <Timer className="size-4 shrink-0 text-link" aria-hidden="true" />
            <Progress
              max={timer.durationSeconds}
              value={Math.min(timer.durationSeconds, remaining)}
              aria-label={clockLabel}
            />
            <span
              className="shrink-0 text-xs tabular-nums text-link"
              role="timer"
              aria-label={clockLabel}
            >
              {Math.min(timer.durationSeconds, Math.ceil(remaining))} с
            </span>
          </div>
        )}
      </div>
      {controls && nominee && player && !player.exiled && !view.winner && (
        <div className="grid gap-1">
          <Button
            type="button"
            variant="default"
            className="min-h-11"
            aria-label={`Проголосовать за казнь игрока №${nominee.seat + 1} · ${nominee.name}`}
            disabled={controls.disabled || !expiresAt || remaining === 0 || voted || noGhostVote}
            onClick={handleVote}
          >
            <Vote aria-hidden="true" />
            Проголосовать за №{nominee.seat + 1}
          </Button>
          {(voted || noGhostVote) && (
            <Text role="status" className="m-0 text-xs wrap-anywhere text-muted-foreground">
              {voted ? 'Ваш голос принят.' : 'Посмертный голос уже использован.'}
            </Text>
          )}
        </div>
      )}
    </div>
  );
};
