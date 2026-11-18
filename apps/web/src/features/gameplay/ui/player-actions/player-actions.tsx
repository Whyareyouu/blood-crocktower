import styles from './style.module.css';
import { Form } from '@shared/ui';
import { useForm, useWatch } from 'react-hook-form';
import { useRoleCatalog } from '@entities/role';
import type { GameView, RoomView } from '@shared/api';
import { Button, Select, Text, Textarea } from '@shared/ui';
import type { ChangeEvent, SubmitEvent } from 'react';
import {} from 'react';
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

  const handleNominate = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    send({ kind: 'nominate', targetId: String(new FormData(e.currentTarget).get('target')) });
  };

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
    <div className={styles['game-actions']}>
      {day && <PublicAbilities view={view} disabled={disabled} send={send} />}
      {view.phase === 'nominations' && (
        <Form onSubmit={handleNominate}>
          <label className={styles.elementlabel}>
            Кого номинировать
            <Select name="target" required disabled={disabled}>
              <PlayerOptions view={view} />
            </Select>
          </label>
          <Button disabled={disabled}>Номинировать</Button>
        </Form>
      )}
      {['day', 'nominations', 'voting', 'execution'].includes(view.phase) && (
        <details>
          <summary className={styles.elementsummary}>Публичное действие Истребителя</summary>
          <Text className={styles['field-help']}>
            Любой игрок может заявить это действие для блефа. Результат определяет сервер.
          </Text>
          <Form onSubmit={handleSlayer}>
            <label className={styles.elementlabel}>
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
          <summary className={styles.elementsummary}>Отправить ночной выбор Рассказчику</summary>
          <Text className={styles['field-help']}>
            Выбор приватен. Возможность отправить его не подтверждает настоящую роль. Рассказчик
            разрешает действия в ночном порядке.
          </Text>
          <Form methods={methods} onSubmit={handleNightChoice}>
            <label className={styles.elementlabel}>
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
            <label className={styles.elementlabel}>
              Первая цель
              <Select name="first" disabled={disabled} defaultValue="">
                <PlayerOptions view={view} optional />
              </Select>
            </label>
            <label className={styles.elementlabel}>
              Вторая цель
              <Select name="second" disabled={disabled} defaultValue="">
                <PlayerOptions view={view} optional />
              </Select>
            </label>
            <label className={styles.elementlabel}>
              Третья цель
              <Select name="third" disabled={disabled} defaultValue="">
                <PlayerOptions view={view} optional />
              </Select>
            </label>
            <label className={styles.elementlabel}>
              Пояснение выбора
              <Textarea name="text" rows={2} maxLength={2000} disabled={disabled} />
            </label>
            <Button disabled={disabled}>Отправить ночной выбор</Button>
          </Form>
        </details>
      )}
      <Form onSubmit={handleClaim}>
        <label className={styles.elementlabel}>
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
    </div>
  );
};
