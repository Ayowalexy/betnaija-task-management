import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { UtilityRequestFilters, UtilityRequestStatus } from '@/types/index.js';

const STATUS_VALUES: UtilityRequestStatus[] = ['pending', 'approved', 'rejected', 'completed', 'cancelled'];

/** 'all' or a single status — the list's status tabs. */
export type UtilityRequestStatusTab = UtilityRequestStatus | 'all';

interface UseUtilityRequestFiltersReturn {
  filters: UtilityRequestFilters;
  status: UtilityRequestStatusTab;
  page: number;
  setFilter: (updates: Partial<UtilityRequestFilters>) => void;
  setStatus: (status: UtilityRequestStatusTab) => void;
  setPage: (page: number) => void;
  resetFilters: () => void;
}

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : []);

/**
 * List state (filters, status tab, page) lives in the URL search params so it survives reloads,
 * back/forward and shared links. Filtering itself happens server-side via utilityRequestsApi.list.
 */
export function useUtilityRequestFilters(): UseUtilityRequestFiltersReturn {
  const [params, setParams] = useSearchParams();

  const filters = useMemo<UtilityRequestFilters>(() => ({
    departmentIds: list(params.get('dept')),
    utilityIds: list(params.get('utility')),
    statuses: [],
    dateFrom: params.get('from'),
    dateTo: params.get('to'),
    search: params.get('q') ?? '',
  }), [params]);

  const rawStatus = params.get('status');
  const status: UtilityRequestStatusTab = STATUS_VALUES.includes(rawStatus as UtilityRequestStatus)
    ? (rawStatus as UtilityRequestStatus)
    : 'all';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const update = useCallback((patch: Record<string, string | null>, resetPage = true) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      // Changing what's listed invalidates the current page.
      if (resetPage) next.delete('page');
      return next;
    }, { replace: true });
  }, [setParams]);

  const setFilter = useCallback((u: Partial<UtilityRequestFilters>) => {
    const patch: Record<string, string | null> = {};
    if (u.departmentIds !== undefined) patch.dept = u.departmentIds.join(',') || null;
    if (u.utilityIds !== undefined) patch.utility = u.utilityIds.join(',') || null;
    if (u.dateFrom !== undefined) patch.from = u.dateFrom || null;
    if (u.dateTo !== undefined) patch.to = u.dateTo || null;
    if (u.search !== undefined) patch.q = u.search.trim() || null;
    update(patch);
  }, [update]);

  const setStatus = useCallback((s: UtilityRequestStatusTab) => update({ status: s === 'all' ? null : s }), [update]);
  const setPage = useCallback((p: number) => update({ page: p > 1 ? String(p) : null }, false), [update]);
  const resetFilters = useCallback(
    () => update({ dept: null, utility: null, from: null, to: null, q: null }),
    [update],
  );

  return { filters, status, page, setFilter, setStatus, setPage, resetFilters };
}
