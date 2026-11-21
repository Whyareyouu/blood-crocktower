import type { GameArbitration, GameView } from '@shared/api';
import { Button, Text, Title } from '@shared/ui';
import { Send } from '../../model/types';
import { ProgramClock } from '../program-clock/program-clock';

const nextAction = (view: GameView, night: boolean) => {
  if (night) return 'Завершить общий ночной шаг';
  if (view.ballot) {
    return view.candidateVoting && view.ballot.kind !== 'exile'
      ? 'Закрыть окно кандидата'
      : 'Подсчитать следующий голос';
  }
  if (view.pending) return 'Разрешить публичную заявку';
  if (view.phase === 'day') return 'Открыть номинации';
  if (view.phase === 'nominations') {
    if (!view.candidateVoting) return 'Завершить номинации и провести казнь';
    return view.nominees?.length ? 'Начать голосование' : 'Закрыть номинации';
  }
  return 'Продолжить партию';
};

export const ModeratorControls = ({
  disabled,
  arbitration,
  send,
  night,
  view,
}: {
  disabled: boolean;
  arbitration: GameArbitration;
  send: Send;
  night: boolean;
  view: GameView;
}) => {
  if (view.recoveryPaused) return null;

  const handleAdvance = () => {
    return send({ kind: 'advance' });
  };

  const handlePause = () => {
    return send({ kind: 'pause' });
  };

  const handleResume = () => {
    return send({ kind: 'resume' });
  };

  const handleRetryStep = () => {
    return send({ kind: 'retry_step' });
  };

  const firstNominee =
    view.phase === 'nominations' && view.candidateVoting
      ? view.players
          .filter((player) => view.nominees?.some((candidate) => candidate.nomineeId === player.id))
          .sort((a, b) => a.seat - b.seat)[0]
      : undefined;
  const next = nextAction(view, night);
  const waitingForVote = arbitration.proposals.some(
    (proposal) => proposal.id && proposal.status === 'pending',
  );
  const canResume = arbitration.resumeAllowed !== false;
  const canRetry = arbitration.resumeAllowed !== true;

  return (
    <div className="grid gap-6">
      {!arbitration.paused && (
        <section className="grid gap-4 border-t border-(--border) pt-6">
          <Text className="m-0 text-xs text-muted-foreground">Следующий шаг</Text>
          <Title as="h4" variant="subtitle" className="m-0 font-sans text-base">
            {arbitration.timed ? 'Автоматический переход' : next}
          </Title>
          {firstNominee && (
            <Text className="m-0 text-sm">
              {arbitration.timed ? 'После сбора номинаций' : 'Закроет сбор номинаций.'}{' '}
              {arbitration.timed ? 'первым будет' : 'Первым будет'} №{firstNominee.seat + 1} ·{' '}
              {firstNominee.name}.
            </Text>
          )}
          {arbitration.timed ? (
            arbitration.timer ? (
              <ProgramClock view={view} />
            ) : (
              <Text className="m-0 text-sm text-muted-foreground">
                Программа продолжит партию, когда завершится текущий этап.
              </Text>
            )
          ) : (
            <Button type="button" variant="default" disabled={disabled} onClick={handleAdvance}>
              {next}
            </Button>
          )}
          {firstNominee && (
            <Text className="m-0 text-xs text-muted-foreground">
              Игроки голосуют по одному кандидату за раз.
            </Text>
          )}
        </section>
      )}
      {waitingForVote ? (
        <Text className="m-0 text-sm text-muted-foreground" role="status">
          Идёт голосование об исправлении. Дождитесь результата.
        </Text>
      ) : arbitration.paused ? (
        <>
          {canResume && (
            <Button type="button" variant="outline" disabled={disabled} onClick={handleResume}>
              Завершить техническую паузу
            </Button>
          )}
          {!canResume && (
            <Text className="m-0 text-sm text-muted-foreground" role="status">
              Партия ждёт завершения игрового шага. Игроки могут проверить свои действия и уточнить
              выбор.
            </Text>
          )}
          {canRetry && (
            <Button type="button" variant="outline" disabled={disabled} onClick={handleRetryStep}>
              Повторить незавершённый шаг после уточнения
            </Button>
          )}
        </>
      ) : (
        <Button type="button" variant="outline" disabled={disabled} onClick={handlePause}>
          Техническая пауза
        </Button>
      )}
    </div>
  );
};
