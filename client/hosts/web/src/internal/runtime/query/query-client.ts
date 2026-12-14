import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

export function createAppQueryClient(onError?: (error: unknown, client: QueryClient) => void) {
  const client: QueryClient = new QueryClient({
    queryCache: new QueryCache({ onError: (error) => onError?.(error, client) }),
    mutationCache: new MutationCache({ onError: (error) => onError?.(error, client) }),
    defaultOptions: {
      queries: {
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
      },
      mutations: {
        retry: false,
      },
    },
  });

  return client;
}
