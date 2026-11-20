'use client';

import type { GameView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import type { Send } from '../../model/types';
import { useDeadlineClock } from '../../model/use-deadline-clock';

export const ProgramClock = ({
  view,
  userId,
  disabled,
  send,
}: {
  view: GameView;
  userId?: string;
  disabled: boolean;
  send: Send;
}) => {
  const arbitration = view.arbitration;
  const timer = arbitration?.timer;
  const running = !!timer?.expiresAt && !arbitration?.paused;
  const remaining = useDeadlineClock(timer?.expiresAt, arbitration?.serverTime, running);

  if (!timer || view.winner) return null;
  const player = view.players.find(({ id }) => id === timer.playerId);
  const labels = {
    night_turn: player ? `Ночное окно · место №${player.seat + 1} · ${player.name}` : 'Ночь',
    discussion: 'Дневное обсуждение',
    nominations: 'Номинации',
    voting: 'Голосование',
  };
  const clock = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
  const eligible = view.players.some(({ id, alive, exiled }) => id === userId && alive && !exiled);
  const voted = !!arbitration?.endDayVoted;
  const threshold = arbitration?.endDayThreshold;

  const handleVote = () => send({ kind: 'end_day_vote', yes: !voted });

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Время игровой фазы">
      <Text className="m-0" role="status">
        {labels[timer.kind]}
      </Text>
      <Text className="m-0 tabular-nums" role="timer">
        {running ? clock : 'На паузе'}
      </Text>
      {timer.kind === 'discussion' && threshold !== undefined && (
        <div className="flex flex-wrap items-center gap-2">
          {eligible && (
            <Button
              type="button"
              variant="outline"
              disabled={disabled || !running}
              aria-pressed={voted}
              onClick={handleVote}
            >
              {voted ? 'Отозвать голос' : 'Голосовать за завершение'}
            </Button>
          )}
          <Text className="m-0 text-sm text-muted-foreground" role="status">
            {arbitration?.endDayVotes ?? 0} из {threshold} голосов за переход к номинациям
          </Text>
        </div>
      )}
    </div>
  );
};
