'use client';

import type { GameView } from '@shared/api';
import { Text } from '@shared/ui';
import { useDeadlineClock } from '../../model/use-deadline-clock';

export const ProgramClock = ({ view, compact = false }: { view: GameView; compact?: boolean }) => {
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
    </div>
  );
};
