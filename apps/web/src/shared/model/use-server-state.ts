'use client';
import { useRef } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';

// Подписка на проекции, поступающие через WebSocket или завершённые HTTP-запросы.
export const useServerState = <T>(
  key: readonly string[],
  initial: T,
): [T, Dispatch<SetStateAction<T>>] => {
  const client = useQueryClient();
  const { data } = useQuery<T>({
    queryKey: key,
    queryFn: skipToken,
    enabled: false,
    initialData: initial,
  });
  const initialRef = useRef(initial);

  const stableKey = JSON.stringify(key);
  const owner = client.getQueryCache().find({ queryKey: key, exact: true });

  const set = (update: SetStateAction<T>) => {
    const queryKey: string[] = JSON.parse(stableKey);
    // Завершившийся после выхода запрос не восстанавливает удалённый приватный кэш.
    if (client.getQueryCache().find({ queryKey, exact: true }) !== owner) return;
    const previous = client.getQueryData<T>(queryKey) ?? initialRef.current;
    const next = typeof update === 'function' ? (update as (value: T) => T)(previous) : update;
    if (next === undefined) client.resetQueries({ queryKey, exact: true });
    else client.setQueryData(queryKey, next);
  };

  return [data === undefined ? initial : data, set];
};
