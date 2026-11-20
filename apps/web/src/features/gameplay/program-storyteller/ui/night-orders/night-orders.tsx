import { Form } from '@shared/ui';
import { useRoleCatalog } from '@entities/role';
import type { GameArbitration, GameView } from '@shared/api';
import { Button, Input, Select, Text } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Send } from '../../model/types';
import { PlayerSelect } from '../player-select';

export const NightOrders = ({
  arbitration,
  view,
  send,
  disabled,
}: {
  arbitration: GameArbitration;
  view: GameView;
  send: Send;
  disabled: boolean;
}) => {
  const { playableRoles, roleName } = useRoleCatalog();

  const handleNightChoice = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({
      kind: 'night_choice',
      ability: String(data.get('ability')),
      role: String(data.get('role') ?? ''),
      targets: ['first', 'second', 'third']
        .map((key) => String(data.get(key) ?? ''))
        .filter(Boolean),
      yes: data.get('yes') === 'on',
    });
  };

  const handleClearOrders = () => {
    return send({ kind: 'clear_orders' });
  };

  const handleNightReady = () => {
    return send({ kind: 'night_ready', yes: !arbitration.ready });
  };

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
    <details open>
      <summary className={'min-h-11 cursor-pointer py-2 text-link'}>Личные ночные заявки</summary>
      <Text>
        Формы одинаковы у всех. Добавьте выбор для каждой способности, которой хотите
        воспользоваться. Для пропуска необязательной способности отправьте заявку без целей. При
        двойном действии сохраните две заявки по порядку. До подтверждения можно очистить список.
        Обязательный выбор за отключившегося участника программа не делает.
      </Text>
      <ol>
        {arbitration.orders.map((order, i) => (
          <li key={i}>
            {roleName(order.ability || order.role || '')}:{' '}
            {(order.targets ?? [])
              .map((id) => view.players.find((p) => p.id === id)?.name)
              .join(', ') || 'без целей'}
            {order.role && order.role !== order.ability && `; ${roleName(order.role)}`}
            {order.yes && '; использовать'}
          </li>
        ))}
      </ol>
      <Form onSubmit={handleNightChoice}>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Заявленная способность
          <Select name="ability" disabled={disabled || arbitration.ready}>
            {playableRoles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nameRu}
              </option>
            ))}
          </Select>
        </label>
        <Text>
          Для обмена Цирюльника Демон сохраняет заявку со способностью «Цирюльник» и двумя целями
          либо без целей для отказа от обмена.
        </Text>
        <div
          className={'grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-4'}
        >
          {['first', 'second', 'third'].map((name, i) => (
            <label className={'my-4 grid min-w-0 gap-2'} key={name}>
              Цель {i + 1}
              <PlayerSelect
                view={view}
                name={name}
                disabled={disabled || arbitration.ready}
                optional
              />
            </label>
          ))}
        </div>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Выбранная / угаданная роль (Философ, Игрок, Ведьма, Цереновус, Придворный)
          <Select name="role" disabled={disabled || arbitration.ready}>
            <option value="">Не требуется</option>
            {playableRoles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nameRu}
              </option>
            ))}
          </Select>
        </label>
        <label
          className={[
            'my-4 grid min-w-0 gap-2',
            'flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <Input name="yes" type="checkbox" disabled={disabled || arbitration.ready} />
          Использовать необязательную способность (Профессор, Ассасин, Придворный)
        </label>
        <Button disabled={disabled || arbitration.ready}>Добавить личную заявку</Button>
      </Form>
      <div className={'flex flex-wrap items-center gap-3'}>
        <Button disabled={disabled || arbitration.ready} onClick={handleClearOrders}>
          Очистить мои заявки
        </Button>
        <Button disabled={disabled} aria-pressed={arbitration.ready} onClick={handleNightReady}>
          {arbitration.ready ? 'Изменить мои заявки' : 'Мои ночные заявки готовы'}
        </Button>
      </div>
      <Form onSubmit={handleVisitConsent}>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Согласие на визит заявленной Куртизанки
          <PlayerSelect view={view} name="visitor" disabled={disabled || arbitration.ready} />
        </label>
        <label
          className={[
            'my-4 grid min-w-0 gap-2',
            'flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <Input name="yes" type="checkbox" disabled={disabled || arbitration.ready} />Я согласен на
          визит этого игрока этой ночью
        </label>
        <Button disabled={disabled || arbitration.ready}>Сохранить моё согласие / отказ</Button>
        <Text>
          Согласие не подтверждает настоящую роль посетителя. При действующей способности вы оба
          можете умереть.
        </Text>
      </Form>
      {Object.entries(arbitration.consents).map(([id, yes]) => (
        <Text key={id}>
          Визит {view.players.find((p) => p.id === id)?.name}:{' '}
          {yes ? 'вы согласились' : 'вы отказались'}.
        </Text>
      ))}
    </details>
  );
};
