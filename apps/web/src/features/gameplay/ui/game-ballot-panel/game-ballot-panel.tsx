import styles from './style.module.css';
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
  storyteller,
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
  storyteller: boolean;
}) => {
  const handleVote = () => {
    return send({ kind: 'vote', yes: !ballot.hands[userId] });
  };

  const handleCountVote = () => {
    return send({ kind: 'count_vote' });
  };

  return (
    <div className={styles['ballot']} aria-labelledby="ballot-title">
      <Title as="h4" variant="subtitle" id="ballot-title">
        {ballot.kind === 'exile' ? 'Изгнание' : 'Голосование за'} {name(ballot.nomineeId)}
      </Title>
      <Text>
        Номинирует {name(ballot.nominatorId)}. Порог: {ballot.threshold}. Подсчитано «за»:{' '}
        {ballot.votes}.
      </Text>
      <Text role="status">
        {ballot.index < ballot.order.length
          ? `Следующий голос: ${name(ballot.order[ballot.index])}`
          : 'Подсчёт завершён'}
      </Text>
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
      {playing && !finished && (
        <div className={styles['toolbar']}>
          <Button
            disabled={
              disabled ||
              userId in ballot.counted ||
              (ballot.kind !== 'exile' &&
                !publicVoudon &&
                !view.players.find((p) => p.id === userId)?.alive &&
                !view.players.find((p) => p.id === userId)?.ghostVote)
            }
            aria-pressed={!!ballot.hands[userId]}
            onClick={handleVote}
          >
            {ballot.hands[userId] ? 'Опустить руку' : 'Поднять руку'}
          </Button>
          <Text className={styles['field-help']}>
            Голос фиксируется, когда Рассказчик доходит до вашего места. Дворецкий голосует, только
            если его хозяин держит руку поднятой.
            {publicVoudon &&
              ' При действующей способности Вудуиста голосуют он и мёртвые без расхода жетонов; действительность способности проверяет сервер.'}
          </Text>
        </div>
      )}
      {storyteller && (
        <Button disabled={disabled} onClick={handleCountVote}>
          Подсчитать следующий голос
        </Button>
      )}
    </div>
  );
};
