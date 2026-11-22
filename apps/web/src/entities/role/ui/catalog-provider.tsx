'use client';

import { createContext, useContext } from 'react';
import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@shared/api';
import type { RulesCatalog, Script } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { describeRoleAbility, isRoleImplemented } from '../model/catalog';

const CatalogContext = createContext<RulesCatalog | null>(null);

export const CatalogProvider = ({ children }: { children: ReactNode }) => {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['catalog'],
    queryFn: ({ signal }) => api<RulesCatalog>('/catalog', { signal }),
    staleTime: 300000,
  });

  const handleRetry = () => {
    void refetch();
  };

  if (isPending) return <Text role="status">Загружаем справочник с сервера…</Text>;
  if (isError)
    return (
      <div>
        <Text role="alert">Справочник временно недоступен.</Text>
        <Button onClick={handleRetry}>Повторить загрузку справочника</Button>
      </div>
    );
  return <CatalogContext value={data}>{children}</CatalogContext>;
};

export const useRoleCatalog = () => {
  const catalog = useContext(CatalogContext);

  if (!catalog) throw new Error('Каталог должен быть загружен с сервера.');
  const allRoles = catalog.roles;
  const implementedRoles = allRoles.filter(isRoleImplemented);
  const playableRoles = implementedRoles.filter((role) => role.team !== 'fabled');

  const scriptRoles = (script: Script) =>
    playableRoles.filter(
      (role) =>
        role.team !== 'traveller' &&
        (script === 'experimental'
          ? role.edition === 'carousel' || role.edition === 'tb'
          : role.edition ===
            { trouble_brewing: 'tb', bad_moon_rising: 'bmr', sects_and_violets: 'snv' }[script]),
    );

  const roleName = (id?: string) =>
    allRoles.find((role) => role.id === id)?.nameRu ??
    {
      minioninfo: 'Знакомство Приспешников',
      demoninfo: 'Знакомство Демона',
      role_change: 'Изменение персонажа',
      alignment_change: 'Изменение стороны',
    }[id ?? ''] ??
    id ??
    '—';

  const roleDescription = (id?: string) => {
    const role = allRoles.find((item) => item.id === id);
    return role ? describeRoleAbility(role) : '';
  };

  return {
    allRoles,
    mechanics: catalog.mechanics,
    playableRoles,
    travelerRoles: playableRoles.filter((role) => role.team === 'traveller'),
    fabledRoles: implementedRoles.filter((role) => role.team === 'fabled'),
    scriptRoles,
    roleName,
    roleDescription,
  };
};
