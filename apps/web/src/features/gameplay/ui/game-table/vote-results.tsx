import type { GameView } from '@shared/api';
import { Text } from '@shared/ui';
import { voteCountLabel } from '../../lib/helpers';
import { CandidateRow } from './candidate-row';

export const VoteResults = ({ view, resultDay }: { view: GameView; resultDay: number }) => {
  const events = view.history.filter((event) => event.day === resultDay);
  const byId = new Map(view.players.map((player) => [player.id, player]));
  const ballots = events
    .filter((event) => event.kind === 'ballot')
    .map((event) => ({ event, player: byId.get(event.targetId ?? '') }))
    .sort((a, b) => (a.player?.seat ?? Infinity) - (b.player?.seat ?? Infinity));
  const executions = events.filter((event) => event.kind === 'execution');
  const ahead = view.blockId ? byId.get(view.blockId) : undefined;
  const awaitingExecution = view.phase === 'execution' && !executions.length;
  let outcome = 'День завершился без казни.';
  if (awaitingExecution) {
    if (view.secretVoting) outcome = 'Тайное голосование завершилось.';
    else if (view.tied) outcome = 'Равенство голосов. Казни не будет.';
    else if (ahead) outcome = `Ожидается казнь №${ahead.seat + 1} · ${ahead.name}.`;
    else outcome = 'Нужное число голосов для казни не набрано.';
  }

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <Text className="m-0 font-semibold">Итоги голосования</Text>
        <Text className="m-0 text-xs text-muted-foreground">День {resultDay}</Text>
      </div>
      <ol
        className="m-0 grid max-h-[var(--candidate-list-max-height,10rem)] min-w-0 list-none gap-1 overflow-y-auto overscroll-contain p-1"
        aria-label="Голоса по кандидатам"
        tabIndex={ballots.length > 3 ? 0 : undefined}
      >
        {ballots.map(({ event, player }, index) => (
          <CandidateRow
            key={`${event.targetId}-${index}`}
            player={player}
            nominator={byId.get(event.playerId ?? '')}
            status={event.secret ? 'Скрыто' : voteCountLabel(event.number ?? 0)}
          />
        ))}
      </ol>
      {executions.length ? (
        <div className="grid gap-1" role="status">
          {executions.map((event, index) => {
            const player = byId.get(event.playerId ?? '');
            return (
              <Text
                key={`${event.playerId}-${index}`}
                className="m-0 text-sm wrap-anywhere text-link"
              >
                Казнь — {player ? `№${player.seat + 1} · ${player.name}` : 'участник'}
              </Text>
            );
          })}
        </div>
      ) : (
        <Text role="status" className="m-0 text-sm wrap-anywhere text-muted-foreground">
          {outcome}
        </Text>
      )}
    </div>
  );
};
