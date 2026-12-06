import { useEffect, useMemo } from 'react';
import type { ReactElement } from 'react';
import { useAuthStore } from '../store/authStore';
import { useUtilityRequestStore } from '../store/utilityRequestStore';
import { useUtilityStore } from '../store/utilityStore';
import { UtilityRequestList } from '../features/utility-requests/components/UtilityRequestList';
import type { UtilityRequestStatusCounts } from '../features/utility-requests/components/UtilityRequestList';
import { useUtilityRequestFilters } from '../features/utility-requests/hooks/useUtilityRequestFilters';
import type { UtilityRequestStatus } from '../types/index';

const PAGE_SIZE = 15;
const STATUSES: UtilityRequestStatus[] = ['pending', 'approved', 'rejected', 'completed', 'cancelled'];

export function UtilityRequestListPage(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const requests = useUtilityRequestStore((s) => s.requests);
  const utilities = useUtilityStore((s) => s.utilities);
  const { filters, status, page, setPage } = useUtilityRequestFilters();

  const isAdmin = currentUser?.role === 'root_admin';
  const isDeptHead = currentUser?.role === 'dept_head';

  const title = isAdmin
    ? 'All Utility Requests'
    : isDeptHead
    ? 'Department Utility Requests'
    : 'My Utility Requests';

  // Scope (root_admin: all; dept_head: own dept + own requests; others: own requests) plus every
  // filter except status — shared by the list and the per-status tab counts, as in the API build.
  const matching = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return requests
      .filter((r) =>
        isAdmin
          ? true
          : isDeptHead
          ? r.departmentId === currentUser?.departmentId || r.requestorId === currentUser?.id
          : r.requestorId === currentUser?.id,
      )
      .filter((r) => filters.departmentIds.length === 0 || filters.departmentIds.includes(r.departmentId))
      .filter((r) => filters.utilityIds.length === 0 || filters.utilityIds.includes(r.utilityId))
      .filter((r) => !filters.dateFrom || r.date >= filters.dateFrom)
      .filter((r) => !filters.dateTo || r.date <= filters.dateTo)
      .filter((r) => {
        if (!q) return true;
        const utilityName = utilities.find((u) => u.id === r.utilityId)?.name.toLowerCase() ?? '';
        return r.id.toLowerCase().includes(q) || r.details.toLowerCase().includes(q) || utilityName.includes(q);
      })
      // Newest booking date first, then newest request.
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  }, [requests, utilities, filters, isAdmin, isDeptHead, currentUser?.departmentId, currentUser?.id]);

  const counts = useMemo<UtilityRequestStatusCounts>(() => {
    const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<UtilityRequestStatus, number>;
    for (const r of matching) byStatus[r.status] += 1;
    return { total: matching.length, counts: byStatus };
  }, [matching]);

  const listed = useMemo(
    () => (status === 'all' ? matching : matching.filter((r) => r.status === status)),
    [matching, status],
  );
  const total = listed.length;
  const pageRows = listed.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  // A page past the end (e.g. after a status change elsewhere) falls back to the last real page.
  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (page > lastPage) setPage(lastPage);
  }, [total, page, setPage]);

  return (
    <UtilityRequestList
      title={title}
      requests={pageRows}
      total={total}
      counts={counts}
      showDepartmentFilter={isAdmin}
      pageSize={PAGE_SIZE}
    />
  );
}
