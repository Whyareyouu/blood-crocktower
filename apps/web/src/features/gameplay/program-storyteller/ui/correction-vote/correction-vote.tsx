import type { GameProposal, GameView } from '@shared/api';
import { Button, Text } from '@shared/ui';
import type { Send } from '../../model/types';
import { useDeadlineClock } from '../../model/use-deadline-clock';

export const CorrectionVote = ({
  proposal,
  view,
  userId,
  disabled,
  send,
}: {
  proposal: GameProposal;
  view: GameView;
  userId: string;
  disabled: boolean;
  send: Send;
}) => {
  const active = proposal.status === 'pending' && !!proposal.id;
  const ending = proposal.kind === 'end_game';
  const remaining = useDeadlineClock(proposal.expiresAt, view.arbitration?.serverTime, active);

  const eligible = proposal.eligible ?? [];
  const votes = proposal.votes ?? {};
  const yes = eligible.filter((id) => votes[id] === true).length;
  const canVote = active && eligible.includes(userId);

  const nameOf = (id: string) => view.players.find((player) => player.id === id)?.name ?? id;

  const handleYes = () => send({ kind: 'proposal_vote', proposalId: proposal.id, yes: true });

  const handleNo = () => send({ kind: 'proposal_vote', proposalId: proposal.id, yes: false });

  const status = {
    pending: proposal.id ? 'Идёт голосование' : 'Требуется повторная публикация предложения',
    accepted: ending ? 'Партия прервана' : 'Принято, исправление применено',
    rejected: 'Отклонено',
    failed: 'Исправление не прошло повторную проверку; партия на паузе',
  }[proposal.status];

  return (
    <li className={'my-4 rounded-xl border border-solid border-(--border) p-4 whitespace-pre-wrap'}>
      <Text>
        <strong>{proposal.text}</strong>
      </Text>
      {proposal.reason && <Text>Причина: {proposal.reason}</Text>}
      <Text role="status">{status}</Text>
      {proposal.id && (
        <Text>
          За: {yes} из {eligible.length}. Для принятия нужно: {proposal.threshold ?? 0}. Ответили:{' '}
          {Object.keys(votes).length}.
        </Text>
      )}
      {active && (
        <>
          <Text>
            {remaining > 0 ? `Осталось ${remaining} с.` : 'Сервер подводит итоги.'} После ответа
            всех участников голосование завершится досрочно.
          </Text>
          <Text>
            {ending
              ? 'Партия приостановлена. Список голосующих зафиксирован при открытии голосования.'
              : 'Партия приостановлена. Отключившиеся участники учитываются.'}
          </Text>
          <Text>Голосуют: {eligible.map(nameOf).join(', ')}.</Text>
          {canVote ? (
            <div
              className="flex flex-wrap gap-3"
              aria-label={ending ? 'Ваш голос за завершение партии' : 'Ваш голос за исправление'}
            >
              <Button
                onClick={handleYes}
                disabled={disabled || remaining === 0}
                aria-pressed={votes[userId] === true}
              >
                За
              </Button>
              <Button
                onClick={handleNo}
                disabled={disabled || remaining === 0}
                aria-pressed={votes[userId] === false}
              >
                Против
              </Button>
            </div>
          ) : (
            <Text>Вы не входите в зафиксированный состав голосующих.</Text>
          )}
        </>
      )}
    </li>
  );
};
