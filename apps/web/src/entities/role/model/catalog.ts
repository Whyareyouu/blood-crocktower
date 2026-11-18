import type { CatalogRole } from '@shared/api';

export type Role = CatalogRole;

export const alignmentName = (alignment: string) =>
  alignment === 'good' ? 'Добро' : alignment === 'evil' ? 'Зло' : 'Не назначена';
