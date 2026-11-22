import type { GameView } from '@shared/api';
import { Button, Form, Select, Text, Title } from '@shared/ui';
import type { SubmitEvent } from 'react';
import type { Send } from '../../model/types';
import { useDeadlineClock } from '../../program-storyteller';

const titles = {
  psychopath: 'Камень, ножницы, бумага',
  boomdandy: 'Последний выбор после взрыва',
  politician: 'Решение об исходе партии',
};

export const ExpansionContest = ({
  contest,
  name,
  send,
  disabled,
}: {
  contest: NonNullable<GameView['expansionContest']>;
  name: (id: string) => string;
  send: Send;
  disabled: boolean;
}) => {
  const remaining = useDeadlineClock(contest.expiresAt, undefined, !contest.paused);

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (contest.kind === 'psychopath') {
      send({ kind: 'expansion_ability', ability: 'contest', number: Number(data.get('gesture')) });
    } else {
      const targetId = String(data.get('target') ?? '');
      send({ kind: 'expansion_ability', ability: 'contest', targetId });
    }
  };

  return (
    <section className="grid gap-3 rounded-xl bg-card p-4" aria-label={titles[contest.kind]}>
      <Title as="h3" variant="subtitle">
        {titles[contest.kind]}
      </Title>
      <Text role="status">{contest.paused ? 'Пауза' : `Осталось ${Math.ceil(remaining)} с`}</Text>
      {contest.canAct ? (
        <Form className="grid gap-3" onSubmit={handleSubmit}>
          {contest.kind === 'psychopath' ? (
            <label className="grid gap-2">
              Ваш выбор
              <Select name="gesture" required defaultValue="0">
                <option value="0">Камень</option>
                <option value="1">Бумага</option>
                <option value="2">Ножницы</option>
              </Select>
            </label>
          ) : (
            <label className="grid gap-2">
              {contest.kind === 'politician'
                ? 'Кто больше всего повлиял на поражение своей стороны?'
                : 'Кого выбрать?'}
              <Select name="target" defaultValue="" required={contest.kind === 'boomdandy'}>
                <option value="">
                  {contest.kind === 'politician' ? 'Никто' : 'Выберите игрока'}
                </option>
                {contest.targets.map((id) => (
                  <option key={id} value={id}>
                    {name(id)}
                  </option>
                ))}
              </Select>
            </label>
          )}
          <Button disabled={disabled || contest.paused || remaining === 0}>Подтвердить</Button>
        </Form>
      ) : (
        <Text>Ожидаем решения.</Text>
      )}
    </section>
  );
};
