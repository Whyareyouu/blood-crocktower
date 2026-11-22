import type { Mode, RoomState, Script } from '@shared/api';

export const scripts: Record<Script, string> = {
  trouble_brewing: 'Тучи сгущаются',
  bad_moon_rising: 'Восход кровавой луны',
  sects_and_violets: 'Секты и Вистерии',
  experimental: 'Дополнительные персонажи',
};
export const modes: Record<Mode, string> = {
  human_storyteller: 'Человек-Рассказчик',
  program_storyteller: 'Программный Рассказчик',
};
export const states: Record<RoomState, string> = {
  waiting: 'Ожидание',
  running: 'Идёт партия',
  paused: 'Пауза',
  finished: 'Завершена',
};
