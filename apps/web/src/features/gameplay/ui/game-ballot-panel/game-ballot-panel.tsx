import { Title } from '@shared/ui';
import type { GameBallot, GameView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import { Send } from '../../model/types';

const CandidateBallot = ({
  view,
  userId,
  disabled,
  send,
  storyteller,
  playing,
}: {
  view: GameView;
  userId: string;
  disabled: boolean;
  send: Send;
  storyteller: boolean;
  playing: boolean;
}) => {
  const ballot = view.ballot!;
  const player = view.players.find((p) => p.id === userId);
  const nominee = view.players.find((p) => p.id === ballot.nomineeId);
  const target = view.players.find((p) => p.id === view.voteTargetId);
  const noGhostVote =
    !player?.alive &&
    !player?.ghostVote &&
    !view.players.some((p) => p.travelerRole === 'voudon' && p.alive && !p.exiled);
  const reason = disabled
    ? 'Дождитесь соединения и завершения текущего действия.'
    : target
      ? `Голос уже отдан: №${target.seat + 1} · ${target.name}.`
      : noGhostVote
        ? 'Посмертный голос уже использован.'
        : '';

  const handleVote = () => send({ kind: 'vote', targetId: ballot.nomineeId, yes: true });

  const handleClose = () => send({ kind: 'advance' });

  return (
    <section className="grid gap-3 rounded-xl bg-card p-4" aria-label="Окно голосования">
      <Title as="h4" variant="subtitle" className="m-0">
        Голосование за №{(nominee?.seat ?? 0) + 1} · {nominee?.name}
      </Title>
      <Text className="m-0 text-sm text-muted-foreground">
        Все участники голосуют в одном окне. Один голос одному кандидату за круг. Порог:{' '}
        {ballot.threshold}.
      </Text>
      {playing && (
        <>
          <Button type="button" variant="default" disabled={!!reason} onClick={handleVote}>
            Голосовать за №{(nominee?.seat ?? 0) + 1} · {nominee?.name}
          </Button>
          <Text className="m-0 text-sm" role="status">
            {reason || 'Голос окончательный. Следующий кандидат откроется по решению ведущего.'}
          </Text>
        </>
      )}
      {storyteller && (
        <Button type="button" variant="outline" disabled={disabled} onClick={handleClose}>
          Закрыть окно кандидата
        </Button>
      )}
    </section>
  );
};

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

  if (view.candidateVoting && ballot.kind !== 'exile')
    return (
      <CandidateBallot
        view={view}
        userId={userId}
        disabled={disabled}
        send={send}
        storyteller={storyteller}
        playing={playing && !finished}
      />
    );

  return (
    <div className={'grid gap-4 rounded-xl bg-card p-4'} aria-labelledby="ballot-title">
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
        <div className={'flex flex-wrap items-center gap-3'}>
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
          <Text className={'my-2 text-sm text-muted-foreground'}>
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
