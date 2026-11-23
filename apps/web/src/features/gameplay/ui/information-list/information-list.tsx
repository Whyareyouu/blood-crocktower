import { useRoleCatalog } from '@entities/role';
import type { GameInformation } from '@shared/api';
import { Badge, Card, Text, Title } from '@shared/ui';
import { GrimoireSnapshot } from '../grimoire-players/grimoire-snapshot';

export const InformationList = ({
  information,
  name,
  detailed = false,
}: {
  information: GameInformation[];
  name: (id?: string) => string;
  detailed?: boolean;
}) => {
  const { roleName, roleDescription } = useRoleCatalog();

  if (!information.length) return null;

  return (
    <ol className={detailed ? 'm-0 grid list-none gap-5 p-0' : undefined}>
      {information.map((info, i) => (
        <li
          key={i}
          className={
            detailed
              ? 'border-0 border-t border-solid border-(--border) pt-5 first:border-t-0 first:pt-0'
              : undefined
          }
        >
          {detailed ? (
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <Badge variant="outline">День {info.day}</Badge>
              <Title as="h3" className="text-base">
                {info.role === 'storyteller' ? 'Рассказчик' : roleName(info.role)}
              </Title>
            </div>
          ) : (
            <>
              День {info.day} · {info.role === 'storyteller' ? 'Рассказчик' : roleName(info.role)}
            </>
          )}
          {info.text && (
            <Text
              className={
                detailed ? 'm-0 whitespace-pre-line text-foreground' : 'whitespace-pre-line'
              }
            >
              {info.text}
            </Text>
          )}
          {info.targets?.length ? <Text>Игроки: {info.targets.map(name).join(', ')}</Text> : null}
          {info.learnedRole &&
            (detailed ? (
              <Card className="mt-4 gap-2 bg-muted p-4">
                <Text className="m-0 text-sm">
                  {info.role === 'cerenovus' ? 'Кого изображать' : 'Полученные сведения о роли'}
                </Text>
                <Title as="h4" className="text-base">
                  {roleName(info.learnedRole)}
                </Title>
                <Text className="m-0">
                  {roleDescription(info.learnedRole) || 'Описание роли недоступно.'}
                </Text>
              </Card>
            ) : (
              <Text>Роль: {roleName(info.learnedRole)}</Text>
            ))}
          {info.number !== undefined && <Text>Число: {info.number}</Text>}
          {info.yes !== undefined && <Text>Ответ: {info.yes ? 'да' : 'нет'}</Text>}
          {info.bluffs?.length ? (
            <Text>
              {info.role === 'dreamer' ? 'Возможные роли' : 'Блефы'}:{' '}
              {info.bluffs.map(roleName).join(', ')}
            </Text>
          ) : null}
          {info.grimoire && (
            <details>
              <summary className={'min-h-11 cursor-pointer py-2 text-link'}>
                Увиденный Гримуар
              </summary>
              <GrimoireSnapshot players={info.grimoire} />
              {info.redHerring && <Text>Ложная цель Гадалки: {name(info.redHerring)}.</Text>}
            </details>
          )}
        </li>
      ))}
    </ol>
  );
};
