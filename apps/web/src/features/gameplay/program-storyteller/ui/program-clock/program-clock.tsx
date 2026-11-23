'use client';

import type { GameView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { bindGameCommands, type GameCommandConnection } from '../../../model/game-commands';
import { useDeadlineClock } from '../../model/use-deadline-clock';

export const ProgramClock = ({
  view,
  compact = false,
  discussionVote,
}: {
  view: GameView;
  compact?: boolean;
  discussionVote?: { roomId: string; userId: string; connection: GameCommandConnection };
}) => {
  const arbitration = view.arbitration;
  const timer = arbitration?.timer;
  const running = !!timer?.expiresAt && !arbitration?.paused;
  const remaining = useDeadlineClock(timer?.expiresAt, arbitration?.serverTime, running);

  if (!timer || view.winner) return null;
  const labels = {
    night_turn: 'Ваш ночной ход',
    discussion: 'Дневное обсуждение',
    nominations: 'Номинации',
    voting: 'Голосование',
  };
  const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  const label = labels[timer.kind];
  const voter =
    discussionVote && view.players.find((player) => player.id === discussionVote.userId);
  const showDiscussionVote =
    timer.kind === 'discussion' && view.phase === 'day' && voter && !voter.exiled;
  const threshold = arbitration?.endDayThreshold;
  const voted = !!arbitration?.endDayVoted;
  const commands =
    discussionVote && bindGameCommands(discussionVote.roomId, view, discussionVote.connection);

  const handleVote = () => commands?.send({ kind: 'end_day_vote', yes: !voted });

  return (
    <div
      className={
        compact
          ? 'grid justify-items-center text-center'
          : 'flex flex-wrap items-center gap-x-4 gap-y-2'
      }
    >
      <Text className={compact ? 'm-0 text-xs text-muted-foreground' : 'm-0'} role="status">
        {compact && timer.kind === 'discussion' ? 'Обсуждение' : label}
      </Text>
      <Text className="m-0 tabular-nums" role="timer" aria-label={label}>
        {running ? clock : 'На паузе'}
      </Text>
      {showDiscussionVote && threshold !== undefined && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <Text className="m-0 text-xs text-muted-foreground" role="status">
            За завершение · {arbitration?.endDayVotes ?? 0} из {threshold}
          </Text>
          {voter.alive && commands && (
            <Button
              type="button"
              variant="outline"
              className="text-sm"
              disabled={
                commands.playDisabled || !running || remaining === 0 || !!view.expansionContest
              }
              onClick={handleVote}
            >
              {voted ? 'Отозвать голос' : 'Голосовать за завершение'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
