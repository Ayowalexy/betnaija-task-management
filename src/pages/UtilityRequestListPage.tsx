import { useEffect, useMemo } from 'react';
import type { ReactElement } from 'react';
import { useAuthStore } from '../store/authStore';
import { useUtilityRequests, useUtilityRequestStatusCounts } from '../queries/utilityRequests';
import { UtilityRequestList } from '../features/utility-requests/components/UtilityRequestList';
import { useUtilityRequestFilters } from '../features/utility-requests/hooks/useUtilityRequestFilters';

const PAGE_SIZE = 15;

export function UtilityRequestListPage(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { filters, status, page, setPage } = useUtilityRequestFilters();

  const isAdmin = currentUser?.role === 'root_admin';
  const isDeptHead = currentUser?.role === 'dept_head';

  const title = isAdmin
    ? 'All Utility Requests'
    : isDeptHead
    ? 'Department Utility Requests'
    : 'My Utility Requests';

  // Scoping (root_admin: all; dept_head: own dept + own requests; team_member: own requests)
  // is enforced server-side — the API only needs the UI's own filter selections.
  const countParams = useMemo(() => ({
    departmentIds: filters.departmentIds,
    utilityIds: filters.utilityIds,
    dateFrom: filters.dateFrom,
    dateTo: filters.dateTo,
    search: filters.search,
  }), [filters]);
  const listParams = useMemo(() => ({
    ...countParams,
    statuses: status === 'all' ? [] : [status],
    page,
    limit: PAGE_SIZE,
  }), [countParams, status, page]);

  const list = useUtilityRequests(listParams);
  // Exact per-status totals for the status tabs — same scope and filters as the list.
  const counts = useUtilityRequestStatusCounts(countParams);

  // A page past the end (e.g. after a status change elsewhere) falls back to the last real page.
  const total = list.data?.total;
  useEffect(() => {
    if (total === undefined || list.isPlaceholderData) return;
    const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (page > lastPage) setPage(lastPage);
  }, [total, page, setPage, list.isPlaceholderData]);

  return (
    <UtilityRequestList
      title={title}
      requests={list.data?.data ?? []}
      total={list.data?.total ?? 0}
      counts={counts.data ?? null}
      loading={list.isPending}
      fetching={list.isFetching && !list.isPending}
      error={list.isError ? list.error.message || 'Failed to load utility requests.' : null}
      onRetry={() => void list.refetch()}
      showDepartmentFilter={isAdmin}
      pageSize={PAGE_SIZE}
    />
  );
}
