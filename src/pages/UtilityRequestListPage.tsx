import { useState, useEffect } from 'react';
import type { ReactElement } from 'react';
import type { UtilityRequest } from '../types/index';
import { useAuthStore } from '../store/authStore';
import { utilityRequestsApi } from '../api/utility-requests';
import type { UtilityRequestStatusCounts } from '../api/utility-requests';
import { UtilityRequestList } from '../features/utility-requests/components/UtilityRequestList';
import { useUtilityRequestFilters } from '../features/utility-requests/hooks/useUtilityRequestFilters';

const PAGE_SIZE = 15;

export function UtilityRequestListPage(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { filters, status, page, setPage } = useUtilityRequestFilters();

  const [requests, setRequests] = useState<UtilityRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<UtilityRequestStatusCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = currentUser?.role === 'root_admin';
  const isDeptHead = currentUser?.role === 'dept_head';

  const title = isAdmin
    ? 'All Utility Requests'
    : isDeptHead
    ? 'Department Utility Requests'
    : 'My Utility Requests';

  // Stable key so the effects below only refire when a filter value actually changes.
  const filterKey = JSON.stringify(filters);

  // Exact per-status totals for the status tabs — same scope and filters as the list.
  useEffect(() => {
    let cancelled = false;
    utilityRequestsApi.statusCounts({
      departmentIds: filters.departmentIds,
      utilityIds: filters.utilityIds,
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      search: filters.search,
    })
      .then((res) => { if (!cancelled) setCounts(res); })
      .catch(() => { if (!cancelled) setCounts(null); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    // Scoping (root_admin: all; dept_head: own dept + own requests; team_member: own requests)
    // is enforced server-side — the API only needs the UI's own filter selections.
    utilityRequestsApi.list({
      departmentIds: filters.departmentIds,
      utilityIds: filters.utilityIds,
      statuses: status === 'all' ? [] : [status],
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
      search: filters.search,
      page,
      limit: PAGE_SIZE,
    })
      .then((res) => {
        if (cancelled) return;
        // A page past the end (e.g. after a status change elsewhere) falls back to the last real page.
        const lastPage = Math.max(1, Math.ceil(res.total / PAGE_SIZE));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setRequests(res.data);
        setTotal(res.total);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setRequests([]);
        setTotal(0);
        setError(err instanceof Error ? err.message : 'Failed to load utility requests.');
        setLoading(false);
      });

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterKey, status, page]);

  return (
    <UtilityRequestList
      title={title}
      requests={requests}
      total={total}
      counts={counts}
      loading={loading}
      error={error}
      showDepartmentFilter={isAdmin}
      pageSize={PAGE_SIZE}
    />
  );
}
