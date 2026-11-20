import { useQuery } from '@tanstack/react-query';
import { api } from '@shared/api';
import type { AccountHistory } from '@shared/api';
import { useLobbyContext } from './context';

export const useAccountHistory = () => {
  const { session } = useLobbyContext();
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['lobby', session.user.id, 'account-history'],
    queryFn: ({ signal }) => api<AccountHistory>('/users/me/history', { signal }),
    staleTime: 30000,
  });

  const retry = () => void refetch();

  return { results: data?.entries ?? [], pending: isPending, error, retry };
};
