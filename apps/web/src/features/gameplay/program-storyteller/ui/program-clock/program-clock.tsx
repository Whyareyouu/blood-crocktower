'use client';

import type { GameView } from '@shared/api';
import { Text } from '@shared/ui';
import { useDeadlineClock } from '../../model/use-deadline-clock';

export const ProgramClock = ({ view }: { view: GameView }) => {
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

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Время игровой фазы">
      <Text className="m-0" role="status">
        {labels[timer.kind]}
      </Text>
      <Text className="m-0 tabular-nums" role="timer">
        {running ? clock : 'На паузе'}
      </Text>
    </div>
  );
};
