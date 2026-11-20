import { Form } from '@shared/ui';
import { useForm, useWatch } from 'react-hook-form';
import { useRoleCatalog } from '@entities/role';
import type { GameView, RoomView } from '@shared/api';
import { Button, Select, Text, Textarea } from '@shared/ui';
import type { ChangeEvent, SubmitEvent } from 'react';
import { values } from '../../lib/helpers';
import { Change, Perform, Send } from '../../model/types';
import { PlayerOptions } from '../player-options';
import { PublicAbilities } from '../public-abilities';
import { RoleOptions } from '../role-options';

export const PlayerActions = ({
  day,
  view,
  disabled,
  send,
  night,
  room,
  action,
  onView,
  change,
}: {
  day: boolean;
  view: GameView;
  disabled: boolean;
  send: Send;
  night: boolean;
  room: RoomView;
  action: Perform;
  onView: (view: GameView | null) => void;
  change: Change;
}) => {
  const { roleDescription } = useRoleCatalog();

  const methods = useForm({
    shouldUseNativeValidation: true,
    defaultValues: { nightRole: 'fortuneteller' },
  });
  const nightRole = useWatch({ control: methods.control, name: 'nightRole' });

  const setNightRole = (role: string) => methods.setValue('nightRole', role);

  const handleSlayer = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    send({ kind: 'slayer', targetId: String(new FormData(e.currentTarget).get('target')) });
  };

  const handleNightChoice = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    send({
      kind: 'night_choice',
      role: nightRole,
      targets: values(data, ['first', 'second', 'third']),
      text: String(data.get('text') ?? ''),
    });
  };

  const handleNightRole = (e: ChangeEvent<HTMLSelectElement, HTMLSelectElement>) => {
    return setNightRole(e.target.value);
  };

  const handleClaim = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const text = String(new FormData(form).get('text'));
    void action(async () => {
      onView(
        await change<GameView>(`/rooms/${room.room.id}/game/commands`, 'POST', {
          kind: 'claim',
          text,
        }),
      );
      form.reset();
    });
  };

  return (
    <div className="grid gap-6 rounded-xl bg-card p-4 sm:p-6">
      {day && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-link">
            Другие публичные способности
          </summary>
          <PublicAbilities view={view} disabled={disabled} send={send} />
        </details>
      )}
      {['day', 'nominations', 'voting', 'execution'].includes(view.phase) && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-link">
            Публичное действие Истребителя
          </summary>
          <Text className="text-sm text-muted-foreground">
            Любой игрок может заявить это действие для блефа. Результат определяет сервер.
          </Text>
          <Form onSubmit={handleSlayer}>
            <label className="my-4 grid gap-2">
              Цель выстрела
              <Select name="target" required disabled={disabled}>
                <PlayerOptions view={view} />
              </Select>
            </label>
            <Button disabled={disabled || !!view.pending}>Заявить выстрел</Button>
          </Form>
        </details>
      )}
      {night && room.room.mode === 'human_storyteller' && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-link">
            Отправить ночной выбор Рассказчику
          </summary>
          <Text className="text-sm text-muted-foreground">
            Выбор приватен. Возможность отправить его не подтверждает настоящую роль. Рассказчик
            разрешает действия в ночном порядке.
          </Text>
          <Form methods={methods} onSubmit={handleNightChoice}>
            <label className="my-4 grid gap-2">
              Заявленная способность
              <Select
                name="nightRole"
                value={nightRole}
                onChange={handleNightRole}
                disabled={disabled}
              >
                <RoleOptions />
              </Select>
            </label>
            <Text>{roleDescription(nightRole)}</Text>
            <label className="my-4 grid gap-2">
              Первая цель
              <Select name="first" disabled={disabled} defaultValue="">
                <PlayerOptions view={view} optional />
              </Select>
            </label>
            <label className="my-4 grid gap-2">
              Вторая цель
              <Select name="second" disabled={disabled} defaultValue="">
                <PlayerOptions view={view} optional />
              </Select>
            </label>
            <label className="my-4 grid gap-2">
              Третья цель
              <Select name="third" disabled={disabled} defaultValue="">
                <PlayerOptions view={view} optional />
              </Select>
            </label>
            <label className="my-4 grid gap-2">
              Пояснение выбора
              <Textarea name="text" rows={2} maxLength={2000} disabled={disabled} />
            </label>
            <Button disabled={disabled}>Отправить ночной выбор</Button>
          </Form>
        </details>
      )}
      <details>
        <summary className="min-h-11 cursor-pointer py-2 text-link">Публичное заявление</summary>
        <Form onSubmit={handleClaim}>
          <label className="my-4 grid gap-2">
            Публичное заявление
            <Textarea
              name="text"
              required
              maxLength={2000}
              rows={2}
              disabled={disabled}
              placeholder="Ваше заявление о роли или действии"
            />
          </label>
          <Button disabled={disabled}>Опубликовать заявление</Button>
        </Form>
      </details>
    </div>
  );
};
