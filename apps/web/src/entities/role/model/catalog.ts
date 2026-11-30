import type { CatalogRole } from '@shared/api';

export type Role = CatalogRole;

export const isRoleImplemented = (role: Role) =>
  role.implementationStatus === 'implemented' ||
  (role.implementationStatus === undefined &&
    ['tb', 'bmr', 'snv', 'fabled'].includes(role.edition));

export const abilityTypeLabels: Record<Role['abilityType'], string> = {
  active: 'Активная способность',
  passive: 'Пассивная способность',
  mixed: 'Активная и пассивная способность',
};

export const describeRoleAbility = (role: Role) =>
  [abilityTypeLabels[role.abilityType], role.abilityRu].filter(Boolean).join('. ');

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
