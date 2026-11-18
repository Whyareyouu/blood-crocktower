export const phases: Record<string, string> = {
  preparation: 'Подготовка',
  first_night: 'Первая ночь',
  night: 'Ночь',
  dawn: 'Рассвет',
  day: 'День',
  nominations: 'Номинации',
  nomination_pending: 'Решение по номинации',
  voting: 'Голосование',
  execution: 'Казнь',
  dusk: 'Закат',
  fiddler: 'Состязание Скрипача',
  finished: 'Партия завершена',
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
