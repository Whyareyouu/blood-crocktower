import { useEffect, useRef } from 'react';
import type { GameView } from '@shared/api';
import { Text } from '@shared/ui';
import { voteCountLabel } from '../../lib/helpers';
import { CandidateRow } from './candidate-row';

export const CandidateRound = ({ view }: { view: GameView }) => {
  const list = useRef<HTMLOListElement>(null);

  const active = view.ballot?.kind !== 'exile' ? view.ballot?.nomineeId : undefined;

  useEffect(() => {
    const container = list.current;
    const row = container?.querySelector<HTMLElement>('[aria-current=step]');
    if (!container || !row) return;
    const top = row.offsetTop;
    const bottom = top + row.offsetHeight;
    if (top < container.scrollTop) container.scrollTop = top;
    else if (bottom > container.scrollTop + container.clientHeight) {
      container.scrollTop = bottom - container.clientHeight;
    }
  }, [active]);

  const preparing = view.phase === 'vote_preparation';
  const byId = new Map(view.players.map((player) => [player.id, player]));
  const nominations = new Map(view.nominees?.map((item) => [item.nomineeId, item]));
  const candidates = view.players
    .filter((p) => nominations.has(p.id))
    .sort((a, b) => a.seat - b.seat);
  const activePosition = candidates.findIndex((candidate) => candidate.id === active) + 1;
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <Text className="m-0 font-semibold">Кандидаты</Text>
        <Text className="m-0 shrink-0 text-xs text-muted-foreground">
          {activePosition ? `${activePosition} из ${candidates.length}` : candidates.length}
        </Text>
      </div>
      <ol
        ref={list}
        className="relative m-0 grid max-h-[var(--candidate-list-max-height,10rem)] min-w-0 list-none gap-1 overflow-y-auto overscroll-contain p-1"
        aria-label="Номинанты по местам"
        tabIndex={candidates.length > 3 ? 0 : undefined}
      >
        {candidates.map((candidate) => {
          const nomination = nominations.get(candidate.id);
          if (!nomination) return null;
          let status = active || preparing ? 'Далее' : 'В списке';
          if (candidate.id === active) status = 'Сейчас';
          else if (nomination.completed) {
            status = view.secretVoting ? 'Скрыто' : voteCountLabel(nomination.votes);
          } else if (
            candidate.id === view.pending?.targetId &&
            view.pending.kind === 'nomination'
          ) {
            status = 'На рассмотрении';
          }
          return (
            <CandidateRow
              key={candidate.id}
              player={candidate}
              status={status}
              nominator={byId.get(nomination.nominatorId)}
              active={active === candidate.id}
            />
          );
        })}
      </ol>
    </div>
  );
};
