import { Title, Button, Text } from '@shared/ui';
import type { RoomSummary } from '@shared/api';
import { modes, scripts, states } from '../../lib/constants';
import { useContext } from 'react';
import { LobbyContext } from '../../model/context';

export const RoomCard = ({ r, onSignIn }: { r: RoomSummary; onSignIn?: () => void }) => {
  const model = useContext(LobbyContext);

  const mine = model?.mine ?? [];
  const blocked = model?.blocked ?? false;
  const applications = model?.applications ?? [];

  const handleOpenRoom = () => model?.selectRoom(r.id);

  const handleJoinRoom = () => {
    if (!model) return onSignIn?.();
    void model.join(r.id);
  };

  const handleTravellerApplication = () => {
    if (!model) return onSignIn?.();
    void model.action(async () => {
      const cancel = applications.includes(r.id);
      await model.change(`/rooms/${r.id}/traveller-requests/me`, cancel ? 'DELETE' : 'PUT');
      model.setApplications((list) =>
        cancel ? list.filter((id) => id !== r.id) : [...list, r.id],
      );
    });
  };

  return (
    <li className="relative grid items-center gap-4 border-0 border-t border-solid border-(--border) py-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,2.1fr)_minmax(0,.65fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="min-w-0">
        <Title as="h2" variant="subsection" className="m-0 font-semibold">
          {model ? (
            r.name
          ) : (
            <Button
              type="button"
              variant="link"
              onClick={onSignIn}
              className="text-left font-heading text-inherit after:absolute after:inset-0"
            >
              {r.name}
            </Button>
          )}
        </Title>
        <Text className="mb-0 mt-1 text-sm text-muted-foreground">{scripts[r.script]}</Text>
        <Text className="m-0 text-sm text-muted-foreground">Создатель: {r.creator.login}</Text>
      </div>
      <Text className="m-0 tabular-nums">
        <span className="lg:sr-only">Игроки: </span>
        {r.playerCount} / {r.capacity}
      </Text>
      <Text className="m-0 text-sm text-muted-foreground">{modes[r.mode]}</Text>
      <Text className="m-0">
        <span className="inline-flex rounded-lg bg-secondary px-3 py-2 text-sm">
          {states[r.state]}
        </span>
      </Text>
      <div className="relative z-10 min-w-0">
        {mine.includes(r.id) ? (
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
            className="w-full"
            disabled={blocked || !r.joinable}
            onClick={handleJoinRoom}
          >
            {r.joinable ? 'Присоединиться' : 'Мест нет'}
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={blocked}
            onClick={handleTravellerApplication}
          >
            {applications.includes(r.id) ? 'Отменить заявку' : 'Стать Странником'}
          </Button>
        )}
      </div>
    </li>
  );
};
