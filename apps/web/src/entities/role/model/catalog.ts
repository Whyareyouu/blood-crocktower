import catalog from '../../../../../../docs/rules/catalog.json';
import type { Script } from '@shared/api';
// Общий проверяемый каталог — единственный источник названий и способностей.
export const allRoles = catalog.roles;
export type Role = (typeof allRoles)[number];
export const playableRoles = allRoles.filter((role) => role.team !== 'fabled');
export const travelerRoles = allRoles.filter((role) => role.team === 'traveller');
export const fabledRoles = allRoles.filter((role) => role.team === 'fabled');
export const troubleBrewingRoles = allRoles.filter(
  (role) => role.edition === 'tb' && role.team !== 'traveller',
);
export const scriptRoles = (script: Script) =>
  allRoles.filter(
    (role) =>
      role.edition ===
        { trouble_brewing: 'tb', bad_moon_rising: 'bmr', sects_and_violets: 'snv' }[script] &&
      role.team !== 'traveller',
  );
export const roleName = (id?: string) =>
  allRoles.find((role) => role.id === id)?.nameRu ??
  {
    minioninfo: 'Знакомство Приспешников',
    demoninfo: 'Знакомство Демона',
    role_change: 'Изменение персонажа',
    alignment_change: 'Изменение стороны',
  }[id ?? ''] ??
  id ??
  '—';
export const roleDescription = (id?: string) =>
  allRoles.find((role) => role.id === id)?.abilityRu ?? '';
export const alignmentName = (alignment: string) =>
  alignment === 'good' ? 'Добро' : alignment === 'evil' ? 'Зло' : 'Не назначена';
