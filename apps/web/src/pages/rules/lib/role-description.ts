import type { Role } from '@entities/role';
import roleDescriptions from './role-descriptions.json';

const descriptions: Partial<Record<string, string>> = roleDescriptions;

export const getRoleDescription = (role: Role) => descriptions[role.id] ?? role.abilityRu;
