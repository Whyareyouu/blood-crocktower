export const phases: Record<string, string> = {
  role_deal: 'Раздача ролей',
  preparation: 'Подготовка',
  first_night: 'Первая ночь',
  night: 'Ночь',
  dawn: 'Рассвет',
  day: 'День',
  nominations: 'Номинации',
  nomination_pending: 'Решение по номинации',
  vote_preparation: 'Начало голосования',
  voting: 'Голосование',
  execution: 'Казнь',
  dusk: 'Закат',
  fiddler: 'Состязание Скрипача',
  finished: 'Партия завершена',
};

export const gamePhaseLabel = (phase: string, day: number) => {
  const label = phases[phase] ?? phase;
  if (phase === 'day' || phase === 'night') return `${label} ${day}`;
  if (
    ['nominations', 'nomination_pending', 'vote_preparation', 'voting', 'execution'].includes(phase)
  ) {
    return `День ${day} · ${label}`;
  }
  return label;
};

export const nextPhase: Record<string, string> = {
  preparation: 'Начать первую ночь',
  first_night: 'Перейти к рассвету',
  night: 'Перейти к рассвету',
  dawn: 'Объявить день',
  day: 'Открыть номинации',
  nominations: 'Закрыть номинации',
  execution: 'Перейти к закату',
  dusk: 'Начать следующую ночь',
};
