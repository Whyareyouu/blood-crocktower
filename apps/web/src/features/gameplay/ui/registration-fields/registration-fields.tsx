import { useRoleCatalog } from '@entities/role';
import type { GameGrimoire, GamePlayer } from '@shared/api';
import { Select } from '@shared/ui';

export const RegistrationFields = ({
  grimoire,
  chef = false,
}: {
  grimoire: GameGrimoire;
  chef?: boolean;
}) => {
  const { playableRoles } = useRoleCatalog();

  const players = grimoire.players;

  const ability = (p: GamePlayer) =>
    (p.role === 'apprentice'
      ? grimoire.extra?.abilities?.[p.id]
      : p.role === 'philosopher'
        ? grimoire.snv?.abilities?.[p.id]
        : undefined) || p.role;

  return (
    <>
      {players
        .filter(
          (p) =>
            ability(p) === 'spy' ||
            ability(p) === 'recluse' ||
            grimoire.extra?.revolutionary?.includes(p.id),
        )
        .map((p) => (
          <div key={p.id}>
            <label className={'my-4 grid min-w-0 gap-2'}>
              Регистрация {p.name}
              <Select
                name={`registration:${p.id}`}
                defaultValue=""
                disabled={p.poisoned && !grimoire.extra?.revolutionary?.includes(p.id)}
              >
                <option value="">Настоящая роль и сторона</option>
                {grimoire.extra?.revolutionary?.includes(p.id) && (
                  <>
                    <option value="good">Добрая сторона (Революционер)</option>
                    <option value="evil">Злая сторона (Революционер)</option>
                  </>
                )}
                <option value={ability(p) === 'spy' ? 'good' : 'evil'}>
                  Только {ability(p) === 'spy' ? 'добрая' : 'злая'} сторона
                </option>
                {playableRoles
                  .filter((role) =>
                    grimoire.extra?.revolutionary?.includes(p.id)
                      ? role.team !== 'traveller'
                      : ability(p) === 'spy'
                        ? role.team === 'townsfolk' || role.team === 'outsider'
                        : role.team === 'minion' || role.team === 'demon',
                  )
                  .map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.nameRu}
                    </option>
                  ))}
              </Select>
            </label>
            {chef && !p.poisoned && (
              <div
                className={
                  'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4'
                }
              >
                {[-1, 1].map((direction) => {
                  const index = players.findIndex((player) => player.id === p.id);
                  const neighbor = players[(index + direction + players.length) % players.length];
                  return (
                    <label className={'my-4 grid min-w-0 gap-2'} key={neighbor.id}>
                      Сторона {p.name} для пары с {neighbor.name}
                      <Select name={`registration:${p.id}|${neighbor.id}`} defaultValue="">
                        <option value="">Как в общей регистрации</option>
                        <option value={ability(p) === 'recluse' ? p.role : 'good'}>Добро</option>
                        <option value={ability(p) === 'spy' ? p.role : 'evil'}>Зло</option>
                      </Select>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ))}
    </>
  );
};
