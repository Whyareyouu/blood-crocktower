import { useRoleCatalog } from '@entities/role';
import type { GameInformation } from '@shared/api';
import { Text } from '@shared/ui';
import { GrimoirePlayers } from '../grimoire-players';

export const InformationList = ({
  information,
  name,
}: {
  information: GameInformation[];
  name: (id?: string) => string;
}) => {
  const { roleName } = useRoleCatalog();

  return (
    <>
      {information.length === 0 ? (
        <Text>Личной информации пока нет.</Text>
      ) : (
        <ol>
          {information.map((info, i) => (
            <li key={i}>
              День {info.day} · {roleName(info.role)}
              {info.text && <Text>{info.text}</Text>}
              {info.targets?.length ? (
                <Text>Игроки: {info.targets.map(name).join(', ')}</Text>
              ) : null}
              {info.learnedRole && <Text>Роль: {roleName(info.learnedRole)}</Text>}
              {info.number !== undefined && <Text>Число: {info.number}</Text>}
              {info.yes !== undefined && <Text>Ответ: {info.yes ? 'да' : 'нет'}</Text>}
              {info.bluffs?.length ? (
                <Text>Блефы: {info.bluffs.map(roleName).join(', ')}</Text>
              ) : null}
              {info.grimoire && (
                <details>
                  <summary className={'min-h-11 cursor-pointer py-2 text-link'}>
                    Увиденный Гримуар
                  </summary>
                  <GrimoirePlayers players={info.grimoire} />
                  {info.redHerring && <Text>Ложная цель Гадалки: {name(info.redHerring)}.</Text>}
                </details>
              )}
            </li>
          ))}
        </ol>
      )}
    </>
  );
};
