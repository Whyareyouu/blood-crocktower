import type { SubmitEvent } from 'react';
import { useRoleCatalog } from '@entities/role';
import type { GameView } from '@shared/api';
import { Button, Form, Input, Select, Text, Textarea } from '@shared/ui';
import type { Send } from '../../model/types';
import { PlayerSelect } from '../player-select';

export const NightOrders = ({
  view,
  send,
  disabled,
}: {
  view: GameView;
  send: Send;
  disabled: boolean;
}) => {
  const { playableRoles, roleName } = useRoleCatalog();

  const arbitration = view.arbitration;
  const savedChoice = view.self?.choice;
  const manualChoice = savedChoice?.kind === 'night_choice' ? savedChoice : undefined;
  const orders = arbitration?.orders ?? (manualChoice ? [manualChoice] : []);
  const locked =
    disabled || (arbitration?.timed ? !arbitration.nightInputOpen : !!arbitration?.ready);

  const handleNightChoice = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const ability = String(data.get('ability') ?? '');
    const targets = ['first', 'second', 'third']
      .map((key) => String(data.get(key) ?? ''))
      .filter(Boolean);
    send(
      arbitration
        ? {
            kind: 'night_choice',
            ability,
            role: String(data.get('role') ?? ''),
            targets,
            yes: data.get('yes') === 'on',
          }
        : {
            kind: 'night_choice',
            role: ability,
            targets,
            text: String(data.get('text') ?? ''),
          },
    );
  };

  const handleClearOrders = () => send({ kind: 'clear_orders' });

  const handleNightReady = () => send({ kind: 'night_ready', yes: !arbitration?.ready });

  const handleVisitConsent = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({
      kind: 'visit_consent',
      targetId: String(data.get('visitor')),
      yes: data.get('yes') === 'on',
    });
  };

  return (
    <>
      <Form onSubmit={handleNightChoice} className="grid min-w-0 gap-4">
        <label className="grid gap-2">
          Способность
          <Select name="ability" defaultValue={view.self?.role ?? ''} required disabled={locked}>
            <option value="" disabled>
              Выберите способность
            </option>
            {playableRoles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.nameRu}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid gap-2">
          Игрок
          <PlayerSelect view={view} name="first" disabled={locked} optional />
        </label>
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-link">
            Дополнительные параметры
          </summary>
          <div className="my-2 grid gap-4">
            <label className="grid gap-2">
              Вторая цель
              <PlayerSelect view={view} name="second" disabled={locked} optional />
            </label>
            <label className="grid gap-2">
              Третья цель
              <PlayerSelect view={view} name="third" disabled={locked} optional />
            </label>
            {arbitration ? (
              <>
                <label className="grid gap-2">
                  Выбранная или угаданная роль
                  <Select name="role" defaultValue="" disabled={locked}>
                    <option value="">Не требуется</option>
                    {playableRoles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.nameRu}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5">
                  <Input name="yes" type="checkbox" disabled={locked} />
                  Использовать необязательную способность
                </label>
              </>
            ) : (
              <label className="grid gap-2">
                Пояснение для Рассказчика
                <Textarea name="text" rows={2} maxLength={2000} disabled={locked} />
              </label>
            )}
          </div>
        </details>
        <Button variant="default" disabled={locked}>
          Подтвердить выбор
        </Button>
      </Form>
      {orders.length > 0 && (
        <div>
          <Text className="m-0 text-sm" role="status">
            {arbitration ? `Сохранено заявок: ${orders.length}.` : 'Выбор отправлен Рассказчику.'}
          </Text>
          <ol>
            {orders.map((order, i) => (
              <li key={i}>
                {roleName(order.ability || order.role)} ·{' '}
                {(order.targets ?? [])
                  .map((id) => view.players.find((p) => p.id === id)?.name ?? id)
                  .join(', ') || 'без целей'}
                {order.role &&
                  order.ability &&
                  order.role !== order.ability &&
                  ` · ${roleName(order.role)}`}
                {order.yes && ' · использовать'}
              </li>
            ))}
          </ol>
        </div>
      )}
      {arbitration && (
        <>
          <Text className="m-0 text-sm text-muted-foreground" role="status">
            {arbitration.timed
              ? arbitration.nightInputOpen
                ? 'Сохраните свой выбор. Если действий нет, дождитесь конца окна.'
                : 'Ваше ночное окно сейчас закрыто.'
              : arbitration.ready
                ? 'Вы подтвердили готовность.'
                : 'Сохраните нужные заявки по порядку. Если действий нет, подтвердите готовность без заявок.'}
          </Text>
          <div className="flex flex-wrap gap-3">
            {!arbitration.timed && (
              <Button
                type="button"
                variant="outline"
                disabled={disabled}
                aria-pressed={arbitration.ready}
                onClick={handleNightReady}
              >
                {arbitration.ready ? 'Изменить мои заявки' : 'Мои ночные заявки готовы'}
              </Button>
            )}
            {orders.length > 0 && (
              <Button type="button" disabled={locked} onClick={handleClearOrders}>
                Очистить мои заявки
              </Button>
            )}
          </div>
          <details>
            <summary className="min-h-11 cursor-pointer py-2 text-link">
              Согласие на ночной визит
            </summary>
            <Form onSubmit={handleVisitConsent} className="my-2 grid gap-4">
              <label className="grid gap-2">
                Кто может прийти
                <PlayerSelect view={view} name="visitor" disabled={locked} />
              </label>
              <label className="flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5">
                <Input name="yes" type="checkbox" disabled={locked} />
                Я согласен на визит этого игрока этой ночью
              </label>
              <Button disabled={locked}>Сохранить решение о визите</Button>
            </Form>
            {Object.entries(arbitration.consents).map(([id, yes]) => (
              <Text key={id}>
                Визит {view.players.find((p) => p.id === id)?.name}:{' '}
                {yes ? 'вы согласились' : 'вы отказались'}.
              </Text>
            ))}
          </details>
        </>
      )}
    </>
  );
};
