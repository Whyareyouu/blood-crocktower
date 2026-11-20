import type { CatalogRole } from '@shared/api';

export type Role = CatalogRole;

export const teams: Record<string, string> = {
  townsfolk: 'Горожане',
  outsider: 'Чужаки',
  minion: 'Приспешники',
  demon: 'Демоны',
  traveller: 'Странники',
  fabled: 'Сказочники',
};

export const alignmentName = (alignment: string) =>
  alignment === 'good' ? 'Добро' : alignment === 'evil' ? 'Зло' : 'Не назначена';
