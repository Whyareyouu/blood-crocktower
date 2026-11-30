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
    <div className={'grid min-w-0 gap-4 rounded-lg bg-background p-4'}>
      <label className={'my-4 grid min-w-0 gap-2'}>
        Роль: {p.name}
        <Select value={roles[p.id] ?? ''} required disabled={disabled} onChange={handleRoles}>
          <RoleOptions optional script={script} />
        </Select>
      </label>
      {travelerRoles.some((r) => r.id === roles[p.id]) && (
        <label className={'my-4 grid min-w-0 gap-2'}>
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
      {['drunk', 'lunatic', 'marionette', 'hermit'].includes(roles[p.id]) && (
        <label className={'my-4 grid min-w-0 gap-2'}>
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
              <RoleOptions
                townsfolk={roles[p.id] === 'drunk' || roles[p.id] === 'hermit'}
                good={roles[p.id] === 'marionette'}
                script={script}
              />
            )}
          </Select>
        </label>
      )}
    </div>
  );
};
