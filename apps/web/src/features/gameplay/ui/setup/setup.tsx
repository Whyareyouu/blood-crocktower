import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import { useForm, useWatch } from 'react-hook-form';
import type { SetStateAction } from 'react';
import { useRoleCatalog } from '@entities/role';
import type { GameAssignment, GameGrimoire, GameView, Script } from '@shared/api';
import { Button, Select, Text } from '@shared/ui';
import { type FormEvent } from 'react';
import { values } from '../../lib/helpers';
import { Send } from '../../model/types';
import { PlayerOptions } from '../player-options';
import { RoleAssignment } from '../role-assignment';
import { RoleOptions } from '../role-options';

export const Setup = ({
  view,
  grimoire,
  script,
  disabled,
  send,
  submitLabel = 'Сохранить состав и секреты',
}: {
  view: GameView;
  grimoire: GameGrimoire;
  script: Script;
  disabled: boolean;
  send: Send;
  submitLabel?: string;
}) => {
  const { travelerRoles } = useRoleCatalog();

  const methods = useForm<{ roles: Record<string, string> }>({
    shouldUseNativeValidation: true,
    defaultValues: { roles: Object.fromEntries(grimoire.players.map((p) => [p.id, p.role])) },
  });
  const roles = useWatch({ control: methods.control, name: 'roles' });

  const setRoles = (update: SetStateAction<Record<string, string>>) =>
    methods.setValue(
      'roles',
      typeof update === 'function' ? update(methods.getValues('roles')) : update,
    );

  const configure = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const assignments: GameAssignment[] = view.players.map((p) => ({
      playerId: p.id,
      role: roles[p.id],
      ...(travelerRoles.some((r) => r.id === roles[p.id])
        ? { alignment: String(data.get(`alignment:${p.id}`)) as 'good' | 'evil' }
        : {}),
      ...(['drunk', 'lunatic', 'marionette', 'hermit'].includes(roles[p.id])
        ? { shownRole: String(data.get(`shown:${p.id}`)) }
        : {}),
    }));
    send({
      kind: 'configure',
      assignments,
      bluffs: values(data, ['bluff1', 'bluff2', 'bluff3']),
      redHerring: String(data.get('redHerring')),
    });
  };

  return (
    <Form methods={methods} className={'grid min-w-0 gap-4'} onSubmit={configure}>
      <Title as="h4" variant="subtitle">
        Состав партии
      </Title>
      <Text>
        Назначьте неповторяющиеся роли с подходящим для числа игроков составом. Сервер проверяет
        таблицу числа игроков и поправки выбранных персонажей. Обычных игроков — 5–15, со
        Странниками — до 20. Пьянице показывается отсутствующий Горожанин, Безумцу — Демон.
      </Text>
      {view.players.map((p) => (
        <RoleAssignment
          key={p.id}
          p={p}
          roles={roles}
          disabled={disabled}
          setRoles={setRoles}
          script={script}
          grimoire={grimoire}
        />
      ))}
      <div
        className={'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4'}
      >
        {[1, 2, 3].map((n) => (
          <label className={'my-4 grid min-w-0 gap-2'} key={n}>
            Блеф Демона {n}
            <Select
              name={`bluff${n}`}
              defaultValue={grimoire.bluffs?.[n - 1] ?? ''}
              required
              disabled={disabled}
            >
              <RoleOptions optional good script={script} />
            </Select>
          </label>
        ))}
      </div>
      <label className={'my-4 grid min-w-0 gap-2'}>
        Ложная цель для Гадалки (добрый игрок)
        <Select name="redHerring" defaultValue={grimoire.redHerring || ''} disabled={disabled}>
          <PlayerOptions view={view} optional />
        </Select>
      </label>
      <Text className={'my-2 text-sm text-muted-foreground'}>
        Укажите цель, если в составе есть Гадалка или Пьяница с показанной ролью Гадалки.
      </Text>
      <Button disabled={disabled}>{submitLabel}</Button>
    </Form>
  );
};
