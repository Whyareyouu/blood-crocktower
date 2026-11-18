import type { QueryClient } from '@tanstack/react-query';

export const clearPrivateQueries = (client: QueryClient) => {
  client.removeQueries({
    predicate: (query) => ['lobby', 'chat'].includes(String(query.queryKey[0])),
  });
};
