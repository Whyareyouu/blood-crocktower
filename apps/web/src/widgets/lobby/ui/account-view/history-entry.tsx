import { useRoleCatalog } from '@entities/role';
import { Button, Card, Text, Title } from '@shared/ui';
import type { AccountEntry } from '../../lib/account-statistics';
import { useLobbyContext } from '../../model/context';
import { scripts, modes } from '../../lib/constants';

export const HistoryEntry = ({
  room,
  role,
  alignment,
  winner,
  participation,
  finishedAt,
}: AccountEntry) => {
  const { selectRoom, blocked } = useLobbyContext();
  const { roleName } = useRoleCatalog();

  const handleOpen = () => selectRoom(room.id);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Title as="h2" id={`history-${room.id}`} tabIndex={-1}>
          {room.name}
        </Title>
        <Button type="button" variant="outline" disabled={blocked} onClick={handleOpen}>
          Открыть итог партии
        </Button>
      </div>
      <Text className="m-0 text-sm text-muted-foreground">
        <time dateTime={finishedAt}>
          {new Intl.DateTimeFormat('ru-RU', {
            dateStyle: 'long',
            timeZone: 'Europe/Moscow',
          }).format(new Date(finishedAt))}
        </time>{' '}
        · {scripts[room.script]} · {modes[room.mode]}
      </Text>
      <Text className="m-0">
        {participation === 'player'
          ? `${roleName(role)} · ${alignment === 'good' ? 'добро' : 'зло'} · ${alignment === winner ? 'Победа' : 'Поражение'}`
          : participation === 'storyteller'
            ? 'Рассказчик'
            : 'Наблюдатель'}{' '}
        · Победило {winner === 'good' ? 'добро' : 'зло'}
      </Text>
    </Card>
  );
};
