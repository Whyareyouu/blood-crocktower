import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, change } from '@shared/api';
import type { ProfileUpdate, UserProfile } from '@shared/api';

export const useProfile = (userId?: string) => {
  const client = useQueryClient();

  const key = ['lobby', userId, 'profile'];
  const {
    data: profile,
    isPending,
    error,
    refetch,
  } = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api<UserProfile>('/users/me/profile', { signal }),
    enabled: !!userId,
    staleTime: 300000,
  });
  const { mutateAsync, isPending: saving } = useMutation({
    mutationFn: (update: ProfileUpdate) => change<UserProfile>('/users/me/profile', 'PUT', update),
  });

  const save = async (update: ProfileUpdate) => {
    const owner = client.getQueryCache().find({ queryKey: key, exact: true });
    const result = await mutateAsync(update);
    if (owner && client.getQueryCache().find({ queryKey: key, exact: true }) === owner)
      client.setQueryData(key, result);
    return result;
  };

  const retry = () => void refetch();

  return { profile, isPending, error, retry, save, saving };
};
