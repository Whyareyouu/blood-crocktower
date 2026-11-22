import { Title } from '@shared/ui';
import type { GameBallot, GameView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { Send } from '../../model/types';

export const GameBallotPanel = ({
  ballot,
  name,
  playing,
  finished,
  disabled,
  userId,
  publicVoudon,
  view,
  send,
}: {
  ballot: GameBallot;
  name: (id?: string | undefined) => string;
  playing: boolean;
  finished: boolean;
  disabled: boolean;
  userId: string;
  publicVoudon: boolean;
  view: GameView;
  send: Send;
}) => {
  const handleVote = () => {
    return send({ kind: 'vote', yes: !ballot.hands[userId] });
  };

  const secret = view.secretVoting && ballot.kind !== 'exile';

  return (
    <div className={'grid gap-4 rounded-xl bg-card p-4'} aria-labelledby="ballot-title">
      <Title as="h4" variant="subtitle" id="ballot-title">
        {ballot.kind === 'exile' ? 'Изгнание' : 'Голосование за'} {name(ballot.nomineeId)}
      </Title>
      <Text>
        Номинирует {name(ballot.nominatorId)}. Порог: {ballot.threshold}.{' '}
        {secret ? 'Голосование тайное.' : `Подсчитано «за»: ${ballot.votes}.`}
      </Text>
      <Text role="status">
        {ballot.index < ballot.order.length
          ? `Следующий голос: ${name(ballot.order[ballot.index])}`
          : 'Подсчёт завершён'}
      </Text>
      {!secret && (
        <ol>
          {ballot.order.map((id, index) => (
            <li key={id} aria-current={index === ballot.index ? 'step' : undefined}>
              {name(id)}:{' '}
              {index < ballot.index
                ? ballot.counted[id]
                  ? 'за'
                  : 'против'
                : ballot.hands[id]
                  ? 'рука поднята'
                  : 'рука опущена'}
            </li>
          ))}
        </ol>
      )}
      {playing && !finished && (
        <div className={'flex flex-wrap items-center gap-3'}>
          <Button
            disabled={
              disabled ||
              userId in ballot.counted ||
              (ballot.kind !== 'exile' &&
                !publicVoudon &&
                !view.self?.bansheeActivated &&
                !view.players.find((p) => p.id === userId)?.alive &&
                !view.players.find((p) => p.id === userId)?.ghostVote)
            }
            aria-pressed={!!ballot.hands[userId]}
            onClick={handleVote}
          >
            {ballot.hands[userId] ? 'Опустить руку' : 'Поднять руку'}
          </Button>
          <Text className={'my-2 text-sm text-muted-foreground'}>
            Голос фиксируется, когда Рассказчик доходит до вашего места. Дворецкий голосует, только
            если его хозяин держит руку поднятой.
            {publicVoudon &&
              ' При действующей способности Вудуиста голосуют он и мёртвые без расхода жетонов; действительность способности проверяет сервер.'}
          </Text>
        </div>
      )}
    </div>
  );
};
