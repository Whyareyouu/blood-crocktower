import { Form } from '@shared/ui';
import type { GameView } from '@shared/api';
import { Button, Input, Text } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Send } from '../../model/types';
import { PlayerSelect } from '../player-select';

export const PublicReactions = ({
  send,
  view,
  disabled,
}: {
  send: Send;
  view: GameView;
  disabled: boolean;
}) => {
  const handleReactionChoice = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({ kind: 'reaction_choice', ability: 'klutz', targets: [String(data.get('target'))] });
  };

  const handleTravelerAction = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    send({
      kind: 'traveler_action',
      targetId: String(data.get('target') ?? ''),
      targets: ['first', 'second'].map((key) => String(data.get(key) ?? '')).filter(Boolean),
      yes: data.get('yes') === 'on',
    });
  };

  return (
    <details>
      <summary className={'min-h-11 cursor-pointer py-2 text-link'}>
        Публичные и отложенные способности
      </summary>
      <Form onSubmit={handleReactionChoice}>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Публичный выбор Олуха после смерти
          <PlayerSelect view={view} name="target" disabled={disabled} />
        </label>
        <Button disabled={disabled}>Сохранить выбор Олуха</Button>
      </Form>
      <Form onSubmit={handleTravelerAction}>
        <Text>
          Дневная способность вашего Странника: Матрона выбирает две цели; Стрелок и Мясник — одну
          основную цель; Судья отмечает решение о казни. Заявка не проверяет скрытые условия
          способности.
        </Text>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Основная цель
          <PlayerSelect view={view} name="target" disabled={disabled} optional />
        </label>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Первая цель Матроны
          <PlayerSelect view={view} name="first" disabled={disabled} optional />
        </label>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Вторая цель Матроны
          <PlayerSelect view={view} name="second" disabled={disabled} optional />
        </label>
        <label
          className={[
            'my-4 grid min-w-0 gap-2',
            'flex min-h-11 items-center gap-3 [&_input]:m-0 [&_input]:min-h-5 [&_input]:w-5',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <Input type="checkbox" name="yes" disabled={disabled} />
          Подтвердить решение
        </label>
        <Button disabled={disabled}>Заявить дневную способность Странника</Button>
      </Form>
    </details>
  );
};
