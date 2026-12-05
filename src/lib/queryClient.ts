import { QueryClient } from '@tanstack/react-query';
import axios from 'axios';

/** Client errors (4xx) won't succeed on retry; network errors and 5xx get two more tries. */
function shouldRetry(failureCount: number, error: unknown): boolean {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined;
  if (status && status >= 400 && status < 500) return false;
  return failureCount < 2;
}

/**
 * One cache for the whole app. Server data lives here; Zustand only holds client/session state
 * (signed-in user, UI, chat connection).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000, // reuse data for 30s across pages before refetching in the background
      gcTime: 5 * 60_000,
      retry: shouldRetry,
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: false,
    },
  },
});
