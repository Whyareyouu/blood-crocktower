import styles from './style.module.css';
import { Title } from '@shared/ui';
import { Form } from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import type { GameGrimoire, GameView } from '@shared/api';
import { Button, Input, Select, Text, Textarea } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { registration, values } from '../../lib/helpers';
import { Send } from '../../model/types';
import { PlayerOptions } from '../player-options';
import { RegistrationFields } from '../registration-fields';
import { RoleOptions } from '../role-options';

export const NightResolution = ({
  view,
  grimoire,
  disabled,
  send,
}: {
  view: GameView;
  grimoire: GameGrimoire;
  disabled: boolean;
  send: Send;
}) => {
  const { playableRoles, roleDescription, roleName } = useRoleCatalog();

  const step = grimoire.nightQueue?.[grimoire.nightIndex];
  if (!step) return <Text>Ночной порядок завершён. Можно перейти к рассвету.</Text>;
  const player = view.players.find((p) => p.id === step.playerId);
  const choice = grimoire.choices?.[step.playerId];

  const handleNightResolve = (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    send({
      kind: 'night_resolve',
      playerId: step.playerId,
      targets: values(data, ['first', 'second', 'third']),
      text: String(data.get('text') ?? ''),
      targetId: String(data.get('targetId') ?? ''),
      successorId: String(data.get('successorId') ?? ''),
      role: String(data.get('role') ?? ''),
      number: Number(data.get('number')),
      yes: data.get('yes') === 'on',
      bluffs: values(data, ['dreamer-good', 'dreamer-evil']),
      registration: registration(data),
    });
  };

  return (
    <Form className={styles['night-resolution']} onSubmit={handleNightResolve}>
      <Title as="h4" variant="subtitle">
        Ночной шаг {grimoire.nightIndex + 1} из {grimoire.nightQueue.length}: {player?.name} ·{' '}
        {roleName(step.role)}
      </Title>
      <Text>{roleDescription(step.role)}</Text>
      <Text>
        Выбор игрока:{' '}
        {choice
          ? `${roleName(choice.role)}; ${(choice.targets ?? []).map((id) => view.players.find((p) => p.id === id)?.name).join(', ') || 'без целей'}`
          : 'ещё не отправлен'}
        .
      </Text>
      <Text className={styles['field-help']}>
        Заполните поля текущей способности. Для Прачки, Библиотекаря и Сыщика — две цели и роль; для
        Гадалки — две цели; для Монаха, Отравителя, Беса, Дворецкого и Смотрителя воронов — одна
        цель. При отравлении или опьянении задайте ложный результат числом, ответом или ролью.
        Обязательный выбор отключившегося игрока не отправляется автоматически.
      </Text>
      <div className={styles['game-grid']}>
        {['first', 'second', 'third'].map((key, i) => (
          <label className={styles.elementlabel} key={key}>
            Цель {i + 1}
            <Select name={key} defaultValue={choice?.targets?.[i] ?? ''} disabled={disabled}>
              <PlayerOptions view={view} optional />
            </Select>
          </label>
        ))}
      </div>
      {step.role === 'dreamer' && (
        <div className={styles['game-grid']}>
          <label className={styles.elementlabel}>
            Добрая роль Сновидца
            <Select name="dreamer-good" required disabled={disabled}>
              <RoleOptions good />
            </Select>
          </label>
          <label className={styles.elementlabel}>
            Злая роль Сновидца
            <Select name="dreamer-evil" required disabled={disabled}>
              {playableRoles
                .filter((r) => r.team === 'minion' || r.team === 'demon')
                .map((r) => (
                  <option value={r.id} key={r.id}>
                    {r.nameRu}
                  </option>
                ))}
            </Select>
          </label>
        </div>
      )}
      <label className={styles.elementlabel}>
        Узнанная или назначаемая роль
        <Select name="role" defaultValue="" disabled={disabled}>
          <RoleOptions optional />
        </Select>
      </label>
      <div className={styles['game-grid']}>
        <label className={styles.elementlabel}>
          Числовой результат
          <Input
            name="number"
            type="number"
            min={0}
            max={20}
            defaultValue={0}
            disabled={disabled}
          />
        </label>
        <label className={[styles.elementlabel, styles['check']].filter(Boolean).join(' ')}>
          <Input name="yes" type="checkbox" disabled={disabled} />
          Ответ «да»
        </label>
      </div>
      <label className={styles.elementlabel}>
        Дополнительная цель / перенаправление смерти
        <Select name="targetId" defaultValue="" disabled={disabled}>
          <PlayerOptions view={view} optional />
        </Select>
      </label>
      <label className={styles.elementlabel}>
        Преемник / вторая дополнительная цель
        <Select name="successorId" defaultValue="" disabled={disabled}>
          <PlayerOptions view={view} optional />
        </Select>
      </label>
      {step.role === 'chef' && (
        <Text className={styles['field-help']}>
          Для Повара сторону Шпиона или Отшельника можно определить отдельно для каждой соседней
          пары.
        </Text>
      )}
      <RegistrationFields grimoire={grimoire} chef={step.role === 'chef'} />
      <label className={styles.elementlabel}>
        Адресный результат или пояснение
        <Textarea name="text" rows={3} maxLength={2000} disabled={disabled} />
      </label>
      <Text className={styles['field-help']}>
        Поля цели перенаправления и преемника также используются специальными способностями.
        Указывайте решение согласно тексту текущего персонажа.
      </Text>
      <Button disabled={disabled}>Разрешить этот ночной шаг</Button>
    </Form>
  );
};
