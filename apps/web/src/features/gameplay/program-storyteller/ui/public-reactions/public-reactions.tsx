import { Form } from '@shared/ui';
import type { GameView } from '@shared/api';
import { Button, Select } from '@shared/ui';
import type { SubmitEvent } from 'react';
import { Send } from '../../model/types';
import { PlayerSelect } from '../player-select';

export const PublicReactions = ({
  send,
  view,
  ability,
  disabled,
}: {
  send: Send;
  view: GameView;
  ability: string;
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
      yes: data.get('decision') === 'yes',
    });
  };

  if (ability === 'klutz') {
    return (
      <Form onSubmit={handleReactionChoice}>
        <label className={'my-4 grid min-w-0 gap-2'}>
          Цель
          <PlayerSelect view={view} name="target" disabled={disabled} />
        </label>
        <Button disabled={disabled}>Объявить выбор</Button>
      </Form>
    );
  }

  return (
    <Form onSubmit={handleTravelerAction} className="grid gap-4">
      {(ability === 'gunslinger' || ability === 'butcher') && (
        <label className="grid gap-2">
          Цель
          <PlayerSelect view={view} name="target" disabled={disabled} />
        </label>
      )}
      {ability === 'matron' && (
        <>
          <label className="grid gap-2">
            Первый игрок
            <PlayerSelect view={view} name="first" disabled={disabled} />
          </label>
          <label className="grid gap-2">
            Второй игрок
            <PlayerSelect view={view} name="second" disabled={disabled} />
          </label>
        </>
      )}
      {ability === 'judge' && (
        <label className="grid gap-2">
          Решение по текущей номинации
          <Select name="decision" disabled={disabled}>
            <option value="yes">Казнить</option>
            <option value="no">Отменить казнь</option>
          </Select>
        </label>
      )}
      <Button disabled={disabled}>Применить</Button>
    </Form>
  );
};
