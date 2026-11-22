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
  const saved = grimoire.choices?.[step.playerId];
  const choice =
    saved?.kind === 'night_choice' &&
    (saved.number === grimoire.nightIndex + 1 || (!saved.ability && saved.role === step.role))
      ? saved
      : undefined;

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
    <Form className={'grid gap-4'} onSubmit={handleNightResolve}>
      <Title as="h4" variant="subtitle">
        Ночной шаг {grimoire.nightIndex + 1} из {grimoire.nightQueue.length}: {player?.name} ·{' '}
        {roleName(step.role)}
      </Title>
      <Text>{roleDescription(step.role)}</Text>
      <Text>
        Выбор игрока:{' '}
        {choice
          ? [
              ...(choice.targets ?? []).map((id) => view.players.find((p) => p.id === id)?.name),
              ...(choice.assignments ?? []).map(
                ({ playerId, role }) =>
                  `${view.players.find((p) => p.id === playerId)?.name ?? '—'} — ${roleName(role)}`,
              ),
              ...(choice.roleChoices ?? []).map(roleName),
              choice.ability && choice.role ? roleName(choice.role) : undefined,
            ]
              .filter(Boolean)
              .join(', ') || 'без целей'
          : 'ещё не отправлен'}
        .
      </Text>
      <Text className={'my-2 text-sm text-muted-foreground'}>
        Заполните поля текущей способности. Для Прачки, Библиотекаря и Сыщика — две цели и роль; для
        Гадалки — две цели; для Монаха, Отравителя, Беса, Дворецкого и Смотрителя воронов — одна
        цель. При отравлении или опьянении задайте ложный результат числом, ответом или ролью.
        Обязательный выбор отключившегося игрока не отправляется автоматически.
      </Text>
      <div
        className={'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4'}
      >
        {['first', 'second', 'third'].map((key, i) => (
          <label className={'my-4 grid min-w-0 gap-2'} key={key}>
            Цель {i + 1}
            <Select name={key} defaultValue={choice?.targets?.[i] ?? ''} disabled={disabled}>
              <PlayerOptions view={view} optional />
            </Select>
          </label>
        ))}
      </div>
      {step.role === 'dreamer' && (
        <div
          className={'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4'}
        >
          <label className={'my-4 grid min-w-0 gap-2'}>
            Добрая роль Сновидца
            <Select name="dreamer-good" required disabled={disabled}>
              <RoleOptions good />
            </Select>
          </label>
          <label className={'my-4 grid min-w-0 gap-2'}>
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
      <label className={'my-4 grid min-w-0 gap-2'}>
        Узнанная или назначаемая роль
        <Select
          name="role"
          defaultValue={choice?.ability ? choice.role || '' : ''}
          disabled={disabled}
        >
          <RoleOptions optional />
        </Select>
      </label>
      <div
        className={'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4'}
      >
        <label className={'my-4 grid min-w-0 gap-2'}>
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
        <label
          className={[
            'my-4 grid min-w-0 gap-2',
            'flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <Input name="yes" type="checkbox" disabled={disabled} />
          Ответ «да»
        </label>
      </div>
      <label className={'my-4 grid min-w-0 gap-2'}>
        Дополнительная цель / перенаправление смерти
        <Select name="targetId" defaultValue="" disabled={disabled}>
          <PlayerOptions view={view} optional />
        </Select>
      </label>
      <label className={'my-4 grid min-w-0 gap-2'}>
        Преемник / вторая дополнительная цель
        <Select name="successorId" defaultValue="" disabled={disabled}>
          <PlayerOptions view={view} optional />
        </Select>
      </label>
      {step.role === 'chef' && (
        <Text className={'my-2 text-sm text-muted-foreground'}>
          Для Повара сторону Шпиона или Отшельника можно определить отдельно для каждой соседней
          пары.
        </Text>
      )}
      <RegistrationFields grimoire={grimoire} chef={step.role === 'chef'} />
      <label className={'my-4 grid min-w-0 gap-2'}>
        Адресный результат или пояснение
        <Textarea name="text" rows={3} maxLength={2000} disabled={disabled} />
      </label>
      <Text className={'my-2 text-sm text-muted-foreground'}>
        Поля цели перенаправления и преемника также используются специальными способностями.
        Указывайте решение согласно тексту текущего персонажа.
      </Text>
      <Button disabled={disabled}>Разрешить этот ночной шаг</Button>
    </Form>
  );
};
