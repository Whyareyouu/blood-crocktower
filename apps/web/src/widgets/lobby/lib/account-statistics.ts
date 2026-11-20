import type { AccountHistoryEntry } from '@shared/api';

export type AccountEntry = AccountHistoryEntry;

export const summarizeResults = (entries: AccountEntry[]) => {
  const played = entries.flatMap((entry) =>
    entry.participation === 'player' && entry.role && entry.alignment
      ? [
          {
            ...entry,
            player: { role: entry.role, alignment: entry.alignment },
            won: entry.alignment === entry.winner,
          },
        ]
      : [],
  );
  const wins = played.filter((entry) => entry.won).length;
  return {
    played,
    wins,
    losses: played.length - wins,
    percentage: played.length ? Math.round((wins / played.length) * 100) : null,
  };
};
