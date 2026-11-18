import styles from './style.module.css';
import { useRoleCatalog } from '@entities/role';
import type { GameGrimoire, GamePublicPlayer, Script } from '@shared/api';
import { Select } from '@shared/ui';
import type { ChangeEvent, Dispatch, SetStateAction } from 'react';
import { RoleOptions } from '../role-options';

export const RoleAssignment = ({
  p,
  roles,
  disabled,
  setRoles,
  script,
  grimoire,
}: {
  p: GamePublicPlayer;
  roles: Record<string, string>;
  disabled: boolean;
  setRoles: Dispatch<SetStateAction<Record<string, string>>>;
  script: Script;
  grimoire: GameGrimoire;
}) => {
  const { playableRoles, scriptRoles, travelerRoles } = useRoleCatalog();

  const handleRoles = (e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setRoles((previous) => ({ ...previous, [p.id]: e.target.value }));
  };

  return (
    <div className={styles['assignment']}>
      <label className={styles.elementlabel}>
        Роль: {p.name}
        <Select value={roles[p.id] ?? ''} required disabled={disabled} onChange={handleRoles}>
          <RoleOptions optional script={script} />
        </Select>
      </label>
      {travelerRoles.some((r) => r.id === roles[p.id]) && (
        <label className={styles.elementlabel}>
          Сторона Странника {p.name}
          <Select
            name={`alignment:${p.id}`}
            defaultValue={
              grimoire.players.find((player) => player.id === p.id)?.alignment || 'good'
            }
            disabled={disabled}
          >
            <option value="good">Добрая</option>
            <option value="evil">Злая</option>
          </Select>
        </label>
      )}
      {['drunk', 'lunatic'].includes(roles[p.id]) && (
        <label className={styles.elementlabel}>
          Показанная роль {p.name}
          <Select
            name={`shown:${p.id}`}
            defaultValue={grimoire.players.find((player) => player.id === p.id)?.shownRole || ''}
            required
            disabled={disabled}
          >
            {roles[p.id] === 'lunatic' ? (
              playableRoles
                .filter(
                  (r) =>
                    r.team === 'demon' &&
                    scriptRoles(script).some((allowed) => allowed.id === r.id),
                )
                .map((r) => (
                  <option value={r.id} key={r.id}>
                    {r.nameRu}
                  </option>
                ))
            ) : (
              <RoleOptions townsfolk script={script} />
            )}
          </Select>
        </label>
      )}
    </div>
  );
};
