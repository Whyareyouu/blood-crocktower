'use client';

import styles from './style.module.css';
import { Title } from '@shared/ui';
import { useClientState } from '@shared/model';
import { useRoleCatalog } from '@entities/role';
import { Input, Select, Text } from '@shared/ui';
import type { ChangeEvent } from 'react';
import {} from 'react';
import { editions, teams } from '../../lib/constants';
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
      `${role.nameRu} ${role.nameEn} ${role.abilityRu}`.toLocaleLowerCase('ru').includes(needle),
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

  return (
    <section className={styles.elementsection} aria-labelledby="roles-title">
      <Title as="h2" variant="section" id="roles-title">
        Персонажи
      </Title>
      <div className={styles['filters']}>
        <label className={styles.elementlabel}>
          Поиск по имени и способности
          <Input value={search} onChange={handleSearch} />
        </label>
        <label className={styles.elementlabel}>
          Сценарий
          <Select value={edition} onChange={handleEdition}>
            <option value="">Все сценарии</option>
            {Object.entries(editions).map(([id, name]) => (
              <option value={id} key={id}>
                {name}
              </option>
            ))}
          </Select>
        </label>
        <label className={styles.elementlabel}>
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
      {roles.map((role) => (
        <RoleCard key={role.id} role={role} />
      ))}
    </section>
  );
};
