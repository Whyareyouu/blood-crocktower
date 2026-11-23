'use client';

import { Title } from '@shared/ui';
import { useClientState } from '@shared/model';
import { useRoleCatalog } from '@entities/role';
import { Accordion, Button, Input, Select, Text } from '@shared/ui';
import type { ChangeEvent } from 'react';
import { editions, teams } from '../../lib/constants';
import { getRoleDescription } from '../../lib/role-description';
import { RoleCard } from '../role-card';

export const RoleCatalog = () => {
  const { allRoles } = useRoleCatalog();

  const [search, setSearch] = useClientState('');
  const [edition, setEdition] = useClientState('');
  const [team, setTeam] = useClientState('');

  const needle = search.trim().toLocaleLowerCase('ru');
  const roles = allRoles.filter(
    (role) =>
      (!edition || role.edition === edition) &&
      (!team || role.team === team) &&
      `${role.nameRu} ${role.nameEn} ${getRoleDescription(role)}`
        .toLocaleLowerCase('ru')
        .includes(needle),
  );

  const handleSearch = (event: ChangeEvent<HTMLInputElement, HTMLInputElement>) => {
    return setSearch(event.target.value);
  };

  const handleEdition = (event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setEdition(event.target.value);
  };

  const handleTeam = (event: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setTeam(event.target.value);
  };

  const handleReset = () => {
    setSearch('');
    setEdition('');
    setTeam('');
  };

  return (
    <section className="mt-8 space-y-5" aria-labelledby="roles-title">
      <Title as="h2" variant="section" id="roles-title">
        Персонажи
      </Title>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 sm:col-span-2">
          Поиск по имени и способности
          <Input value={search} onChange={handleSearch} />
        </label>
        <label className="grid gap-2">
          Набор персонажей
          <Select value={edition} onChange={handleEdition}>
            <option value="">Все наборы</option>
            {Object.entries(editions).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid gap-2">
          Тип персонажа
          <Select value={team} onChange={handleTeam}>
            <option value="">Все типы</option>
            {Object.entries(teams).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <Text role="status">
        Найдено: {roles.length} из {allRoles.length}
      </Text>
      <Accordion multiple>
        {roles.map((role) => (
          <RoleCard key={role.id} role={role} />
        ))}
      </Accordion>
      {!roles.length && (
        <div>
          <Text>Таких персонажей нет. Измените фильтры или поисковый запрос.</Text>
          <Button type="button" variant="outline" onClick={handleReset}>
            Сбросить фильтры
          </Button>
        </div>
      )}
    </section>
  );
};
