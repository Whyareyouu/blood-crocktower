import { useRoleCatalog } from '@entities/role';
import type { Script } from '@shared/api';

export const RoleOptions = ({
  optional = false,
  townsfolk = false,
  good = false,
  script,
}: {
  optional?: boolean;
  townsfolk?: boolean;
  good?: boolean;
  script?: Script;
}) => {
  const { playableRoles, scriptRoles, travelerRoles } = useRoleCatalog();

  return (
    <>
      {optional && <option value="">Не выбрано</option>}
      {(script ? [...scriptRoles(script), ...travelerRoles] : playableRoles)
        .filter(
          (r) =>
            (!townsfolk || r.team === 'townsfolk') &&
            (!good || r.team === 'townsfolk' || r.team === 'outsider'),
        )
        .map((role) => (
          <option key={role.id} value={role.id}>
            {role.nameRu}
          </option>
        ))}
    </>
  );
};
