import { Title } from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import type { GameView, RoomView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { nextPhase } from '../../lib/constants';
import { Send } from '../../model/types';
import { GrimoirePlayers } from '../grimoire-players';
import { InformationList } from '../information-list';
import { NightResolution } from '../night-resolution';
import { PrivateReminders } from '../private-reminders';
import { RegistrationForm } from '../registration-form';
import { Setup } from '../setup';
import { StorytellerTools } from '../storyteller-tools';

export const StorytellerPanel = ({
  view,
  room,
  disabled,
  send,
  name,
  finished,
  night,
}: {
  view: GameView;
  room: RoomView;
  disabled: boolean;
  send: Send;
  name: (id?: string | undefined) => string;
  finished: boolean;
  night: boolean;
}) => {
  const { roleName } = useRoleCatalog();

  const handleAdvance = () => {
    return send({ kind: 'advance' });
  };

  const grimoire = view.grimoire;
  if (!grimoire) return null;
  return (
    <details className={'min-w-0 rounded-xl bg-card p-4 sm:p-6'} open>
      <summary className={'min-h-11 cursor-pointer py-2 text-link'}>
        Закрытый Гримуар Рассказчика
      </summary>
      <Text className={'my-2 text-sm text-muted-foreground'}>
        Эти сведения получает только отдельный Рассказчик. Фактическая смерть ночью объявляется
        игрокам на рассвете.
      </Text>
      {(view.phase === 'preparation' ||
        (view.phase === 'role_deal' && !Object.keys(view.deal?.taken ?? {}).length)) && (
        <Setup
          key={grimoire.players.map((p) => `${p.id}:${p.role}`).join(',')}
          view={view}
          grimoire={grimoire}
          script={room.room.script}
          disabled={disabled}
          send={send}
        />
      )}
      <GrimoirePlayers players={grimoire.players} />
      <PrivateReminders grimoire={grimoire} name={name} />
      {!finished && (
        <StorytellerTools view={view} script={room.room.script} disabled={disabled} send={send} />
      )}
      <details>
        <summary className={'min-h-11 cursor-pointer py-2 text-link'}>
          Выданная игрокам информация
        </summary>
        {Object.entries(grimoire.information ?? {}).map(([id, information]) => (
          <div key={id}>
            <Title as="h4" variant="subtitle">
              {name(id)}
            </Title>
            <InformationList information={information} name={name} />
          </div>
        ))}
      </details>
      {grimoire.bluffs?.length > 0 && (
        <Text>
          Блефы Демона: {grimoire.bluffs.map(roleName).join(', ')}. Ложная цель:{' '}
          {name(grimoire.redHerring)}.
        </Text>
      )}
      {night && (
        <NightResolution
          key={`${view.day}:${grimoire.nightIndex}`}
          view={view}
          grimoire={grimoire}
          disabled={disabled}
          send={send}
        />
      )}
      {view.pending && (
        <RegistrationForm
          view={view}
          grimoire={grimoire}
          disabled={disabled}
          send={send}
          kind={view.pending.kind === 'slayer' ? 'resolve_slayer' : 'resolve_nomination'}
          title={
            view.pending.kind === 'slayer'
              ? 'Разрешить публичный выстрел'
              : 'Разрешить номинацию и способность Девственницы'
          }
        />
      )}
      {!finished && !view.pending && nextPhase[view.phase] && (
        <Button variant="default" disabled={disabled} onClick={handleAdvance}>
          {view.candidateVoting && view.phase === 'day'
            ? 'Завершить обсуждение'
            : nextPhase[view.phase]}
        </Button>
      )}
    </details>
  );
};
