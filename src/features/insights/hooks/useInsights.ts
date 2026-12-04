import { useEffect, useState } from 'react';
import { insightsApi } from '@/services/insights';
import type { InsightFilters, InsightsData } from '@/services/insights';
import { isQueryable } from '../filterParams';

interface State {
  data: InsightsData | null;
  loading: boolean;
  error: string | null;
}

/** Fetches insights for the given filters; cancels the in-flight request when filters change. */
export function useInsights(filters: InsightFilters): State & { reload: () => void } {
  const [state, setState] = useState<State>({ data: null, loading: true, error: null });
  const [nonce, setNonce] = useState(0);
  const key = JSON.stringify(filters);

  useEffect(() => {
    const f = JSON.parse(key) as InsightFilters;
    if (!isQueryable(f)) {
      setState((s) => ({ ...s, loading: false }));
      return;
    }
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    insightsApi
      .get(f, ctrl.signal)
      .then((data) => setState({ data, loading: false, error: null }))
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        setState((s) => ({
          ...s,
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to load insights',
        }));
      });
    return () => ctrl.abort();
  }, [key, nonce]);

  return { ...state, reload: () => setNonce((n) => n + 1) };
}
