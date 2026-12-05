import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { insightsApi } from '@/api/insights';
import type { InsightFilters } from '@/api/insights';
import { analyticsApi } from '@/api/analytics';
import { qk } from './keys';

/** Insights for the given filters; superseded requests are cancelled. */
export function useInsights(filters: Partial<InsightFilters>, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.insights.get(filters),
    queryFn: ({ signal }) => insightsApi.get(filters, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

/** Legacy summary used by the admin dashboard. */
export function useAnalytics(params?: Parameters<typeof analyticsApi.get>[0]) {
  return useQuery({ queryKey: qk.analytics.get(params), queryFn: () => analyticsApi.get(params) });
}
