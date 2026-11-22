import type { GameView, Script } from '@shared/api';
import { Button, Form, Select, Textarea } from '@shared/ui';
import type { SubmitEvent } from 'react';
import type { Send } from '../../model/types';
import { PlayerOptions } from '../player-options';
import { RoleOptions } from '../role-options';

const actions: Record<string, string> = {
  alsaahir: 'Объявить догадку',
  fisherman: 'Получить совет',
  puzzlemaster: 'Угадать пьяного игрока',
  damsel: 'Назвать Дамочку',
  goblin: 'Объявить себя Гоблином',
  vizier: 'Потребовать немедленную казнь',
  cultleader: 'Предложить вступить в культ',
  cult_join: 'Вступить в культ',
  wizard: 'Загадать желание',
  amnesiac: 'Отправить догадку Рассказчику',
  storyteller_trial: 'Номинировать Рассказчика',
  storyteller_vote: 'Проголосовать за казнь Рассказчика',
  psychopath: 'Выбрать жертву',
};

export const isExpansionDayAbility = (ability: string | undefined) =>
  !!ability && Object.hasOwn(actions, ability);

export const ExpansionDayAction = ({
  ability,
  disabled,
  script,
  send,
  view,
}: {
  ability: string;
  disabled: boolean;
  script: Script;
  send: Send;
  view: GameView;
}) => {
  const players = view.players.filter((player) => !player.exiled);
  const needsTarget =
    ability === 'puzzlemaster' || ability === 'damsel' || ability === 'psychopath';

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget, event.nativeEvent.submitter);
    if (ability === 'amnesiac') {
      const text = String(data.get('guess') ?? '').trim();
      if (text) send({ kind: 'expansion_ability', ability, text });
      return;
    }
    if (ability === 'alsaahir') {
      const assignments = players.flatMap(({ id }) => {
        const role = String(data.get(id) ?? '');
        return role ? [{ playerId: id, role }] : [];
      });
      if (assignments.length) send({ kind: 'expansion_ability', ability, assignments });
      return;
    }
    if (ability === 'wizard') {
      const questionId = String(data.get('wish') ?? '');
      const targetId =
        questionId === 'night_protection' ? String(data.get('target') ?? '') : undefined;
      if (questionId === 'night_protection' && !targetId) return;
      send({ kind: 'expansion_ability', ability, questionId, targetId });
      return;
    }
    const targetId = needsTarget ? String(data.get('target') ?? '') : undefined;
    send({ kind: 'expansion_ability', ability, targetId });
  };

  return (
    <Form className="grid gap-3" onSubmit={handleSubmit}>
      {ability === 'amnesiac' && (
        <label className="grid gap-2">
          Что, по-вашему, делает ваша способность?
          <Textarea name="guess" required maxLength={2000} disabled={disabled} />
        </label>
      )}
      {ability === 'alsaahir' &&
        players.map((player) => (
          <label key={player.id} className="grid gap-2">
            {player.name}
            <Select name={player.id} defaultValue="" disabled={disabled}>
              <option value="">Пропустить игрока</option>
              <RoleOptions script={script} />
            </Select>
          </label>
        ))}
      {needsTarget && (
        <label className="grid gap-2">
          Игрок
          <Select name="target" defaultValue="" required disabled={disabled}>
            <PlayerOptions view={view} />
          </Select>
        </label>
      )}
      {ability === 'wizard' ? (
        <>
          <label className="grid gap-2">
            Кого защитить
            <Select name="target" defaultValue="" disabled={disabled}>
              <PlayerOptions view={view} optional />
            </Select>
          </label>
          <Button name="wish" value="night_protection" disabled={disabled}>
            Защитить игрока ближайшей ночью
          </Button>
          <Button name="wish" value="townsfolk_count" disabled={disabled}>
            Узнать число живых Горожан
          </Button>
        </>
      ) : (
        <Button disabled={disabled}>{actions[ability]}</Button>
      )}
    </Form>
  );
};
