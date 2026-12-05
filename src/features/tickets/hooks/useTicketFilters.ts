import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { TicketFilters, TicketPriority, TicketStatus } from '@/types/index';

export type TicketSortKey = 'createdAt' | 'updatedAt' | 'priority' | 'status' | 'title';
export type SortOrder = 'asc' | 'desc';

const SORT_KEYS: TicketSortKey[] = ['createdAt', 'updatedAt', 'priority', 'status', 'title'];

/** URL search-param names for each filter (kept short so links stay readable). */
const PARAM = {
  search: 'q',
  departmentIds: 'dept',
  statuses: 'status',
  priorities: 'priority',
  assigneeId: 'assignee',
  dateFrom: 'from',
  dateTo: 'to',
  slaBreachedFrom: 'slaFrom',
  slaBreachedTo: 'slaTo',
} as const satisfies Record<keyof TicketFilters, string>;

const list = (v: string | null): string[] => (v ? v.split(',').filter(Boolean) : []);

interface UseTicketFiltersReturn {
  filters: TicketFilters;
  page: number;
  sortBy: TicketSortKey;
  sortOrder: SortOrder;
  /** Changing any filter goes back to page 1. */
  setFilter: (updates: Partial<TicketFilters>) => void;
  setPage: (page: number) => void;
  setSort: (sortBy: TicketSortKey, sortOrder: SortOrder) => void;
  resetFilters: () => void;
}

/**
 * Ticket list filters, page and sort, all kept in the URL search params so a filtered view
 * survives a reload and can be shared. Filtering itself happens on the server (ticketsApi.list).
 */
export function useTicketFilters(): UseTicketFiltersReturn {
  const [params, setParams] = useSearchParams();

  const filters = useMemo<TicketFilters>(() => ({
    search: params.get(PARAM.search) ?? '',
    departmentIds: list(params.get(PARAM.departmentIds)),
    statuses: list(params.get(PARAM.statuses)) as TicketStatus[],
    priorities: list(params.get(PARAM.priorities)) as TicketPriority[],
    assigneeId: params.get(PARAM.assigneeId),
    dateFrom: params.get(PARAM.dateFrom),
    dateTo: params.get(PARAM.dateTo),
    slaBreachedFrom: params.get(PARAM.slaBreachedFrom),
    slaBreachedTo: params.get(PARAM.slaBreachedTo),
  }), [params]);

  const page = Math.max(1, Number(params.get('page')) || 1);
  const sortParam = params.get('sort') as TicketSortKey | null;
  const sortBy: TicketSortKey = sortParam && SORT_KEYS.includes(sortParam) ? sortParam : 'createdAt';
  const sortOrder: SortOrder = params.get('order') === 'asc' ? 'asc' : 'desc';

  const setFilter = useCallback((updates: Partial<TicketFilters>) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      (Object.keys(updates) as (keyof TicketFilters)[]).forEach((key) => {
        const value = updates[key];
        const str = Array.isArray(value) ? value.join(',') : (value ?? '');
        if (str) next.set(PARAM[key], str);
        else next.delete(PARAM[key]);
      });
      next.delete('page');
      return next;
    }, { replace: true });
  }, [setParams]);

  const setPage = useCallback((p: number) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (p > 1) next.set('page', String(p));
      else next.delete('page');
      return next;
    });
  }, [setParams]);

  const setSort = useCallback((by: TicketSortKey, order: SortOrder) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (by === 'createdAt' && order === 'desc') {
        next.delete('sort');
        next.delete('order');
      } else {
        next.set('sort', by);
        next.set('order', order);
      }
      next.delete('page');
      return next;
    }, { replace: true });
  }, [setParams]);

  const resetFilters = useCallback(() => {
    setParams((prev) => {
      const next = new URLSearchParams();
      // Sorting isn't a filter — keep it.
      const sort = prev.get('sort');
      const order = prev.get('order');
      if (sort) next.set('sort', sort);
      if (order) next.set('order', order);
      return next;
    }, { replace: true });
  }, [setParams]);

  return { filters, page, sortBy, sortOrder, setFilter, setPage, setSort, resetFilters };
}
