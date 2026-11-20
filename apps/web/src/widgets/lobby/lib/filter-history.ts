import type { AccountHistoryEntry } from '@shared/api';

export const filterHistory = (
  entries: AccountHistoryEntry[],
  filters: { period: string; script: string; mode: string },
  now = new Date(),
) => {
  const localNow = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return entries.filter((entry) => {
    if (
      (filters.script && entry.room.script !== filters.script) ||
      (filters.mode && entry.room.mode !== filters.mode)
    )
      return false;
    const timestamp = Date.parse(entry.finishedAt);
    if (filters.period === 'week')
      return timestamp >= now.getTime() - 7 * 86400000 && timestamp <= now.getTime();
    if (filters.period === 'month') {
      const localDate = new Date(timestamp + 3 * 60 * 60 * 1000);
      return (
        localDate.getUTCFullYear() === localNow.getUTCFullYear() &&
        localDate.getUTCMonth() === localNow.getUTCMonth()
      );
    }
    return true;
  });
};
