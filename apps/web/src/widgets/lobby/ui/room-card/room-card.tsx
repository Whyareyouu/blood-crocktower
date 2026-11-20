import { Title, Button, Text, TableCell, TableRow } from '@shared/ui';
import type { RoomSummary } from '@shared/api';
import { modes, scripts, states } from '../../lib/constants';
import { useContext } from 'react';
import { LobbyContext } from '../../model/context';

export const RoomCard = ({
  r,
  watch,
  onSignIn,
}: {
  r: RoomSummary;
  watch: boolean;
  onSignIn: () => void;
}) => {
  const model = useContext(LobbyContext);

  const mine = model?.mine ?? [];
  const blocked = model?.blocked ?? false;
  const applications = model?.applications ?? [];

  const handleOpenRoom = () => model?.selectRoom(r.id);

  const handleWatch = () => {
    if (!model) return onSignIn();
    model.setWatchRoomId(r.id);
  };

  const handleJoinRoom = () => {
    if (!model) return onSignIn();
    void model.join(r.id);
  };

  const handleTravellerApplication = () => {
    if (!model) return onSignIn();
    void model.action(async () => {
      const cancel = applications.includes(r.id);
      await model.change(`/rooms/${r.id}/traveller-requests/me`, cancel ? 'DELETE' : 'PUT');
      model.setApplications((list) =>
        cancel ? list.filter((id) => id !== r.id) : [...list, r.id],
      );
    });
  };

  return (
    <TableRow className="relative">
      <TableCell className="min-w-44 whitespace-normal">
        <Title as="h2" variant="subsection" className="m-0 font-semibold">
          {r.name}
        </Title>
        <Text className="mb-0 mt-1 text-sm text-muted-foreground">{scripts[r.script]}</Text>
        <Text className="m-0 text-sm text-muted-foreground">
          Создатель: {r.creator.login}
          {r.private && ' · Приватное лобби'}
        </Text>
      </TableCell>
      <TableCell className="tabular-nums">
        {r.playerCount} / {r.capacity}
      </TableCell>
      <TableCell className="whitespace-normal text-muted-foreground">{modes[r.mode]}</TableCell>
      <TableCell>
        <span className="inline-flex rounded-lg bg-secondary px-3 py-2 text-sm">
          {states[r.state]}
        </span>
      </TableCell>
      <TableCell>
        {watch ? (
          <Button type="button" variant="outline" className="w-full" onClick={handleWatch}>
            Смотреть партию
          </Button>
        ) : mine.includes(r.id) ? (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={blocked}
            onClick={handleOpenRoom}
          >
            Открыть комнату
          </Button>
        ) : r.state === 'waiting' ? (
          <Button
            type="button"
            variant="outline"
            className={model ? 'w-full' : 'w-full after:absolute after:inset-0'}
            disabled={blocked || !r.joinable}
            onClick={handleJoinRoom}
          >
            {r.joinable ? 'Присоединиться' : 'Мест нет'}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className={model ? 'w-full' : 'w-full after:absolute after:inset-0'}
            disabled={blocked}
            onClick={handleTravellerApplication}
          >
            {applications.includes(r.id) ? 'Отменить заявку' : 'Стать Странником'}
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
};
