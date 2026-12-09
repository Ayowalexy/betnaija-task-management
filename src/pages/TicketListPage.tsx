import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { useAuthStore } from '../store/authStore';
import { useTickets } from '../queries/tickets';
import { useDebounce } from '../hooks/useDebounce';
import { useTicketFilters } from '../features/tickets/hooks/useTicketFilters';
import { TicketList } from '../features/tickets/components/TicketList';

const PAGE_SIZE = 25;

/** A `YYYY-MM-DD` date input as the start (or end) of that day in the user's own timezone. */
function dayBoundary(date: string | null, end: boolean): string | undefined {
  if (!date) return undefined;
  const d = new Date(`${date}T${end ? '23:59:59.999' : '00:00:00'}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function TicketListPage(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { filters, page, sortBy, sortOrder } = useTicketFilters();
  const search = useDebounce(filters.search.trim().replace(/^#/, ''), 300);

  const isAdmin = currentUser?.role === 'root_admin';
  const isDeptHead = currentUser?.role === 'dept_head';
  // Visibility is enforced by the API: an admin sees everything; everyone else sees their own
  // department's tickets plus any ticket they raised or are assigned to elsewhere.
  const title = isAdmin ? 'All Tickets' : 'Department Tickets';

  const { departmentIds, statuses, priorities, assigneeId, dateFrom, dateTo, slaBreachedFrom, slaBreachedTo } = filters;

  // Built from the URL params; the query key is hashed by value, so only real changes refetch.
  const params = useMemo(() => ({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
    // Only the root admin may filter by department; drop a leftover param for anyone else.
    departmentIds: isAdmin && departmentIds.length ? departmentIds : undefined,
    statuses: statuses.length ? statuses : undefined,
    priorities: priorities.length ? priorities : undefined,
    assigneeId: assigneeId ?? undefined,
    dateFrom: dayBoundary(dateFrom, false),
    dateTo: dayBoundary(dateTo, true),
    slaBreachedFrom: dayBoundary(slaBreachedFrom, false),
    slaBreachedTo: dayBoundary(slaBreachedTo, true),
    sortBy,
    sortOrder,
  }), [page, search, isAdmin, departmentIds, statuses, priorities, assigneeId, dateFrom, dateTo, slaBreachedFrom, slaBreachedTo, sortBy, sortOrder]);

  const { data, isPending, isFetching, error, refetch } = useTickets(params);
  // The export takes the same filters and sort, minus paging: every matching ticket.
  const exportQuery = useMemo(() => {
    if (!isAdmin) return undefined;
    const { page: _page, limit: _limit, ...rest } = params;
    return rest;
  }, [isAdmin, params]);

  return (
    <TicketList
      title={title}
      tickets={data?.data ?? []}
      total={data?.total ?? 0}
      loading={isPending}
      refreshing={isFetching && !isPending}
      error={data ? null : (error?.message || (error ? 'Failed to load tickets' : null))}
      onRetry={() => void refetch()}
      pageSize={PAGE_SIZE}
      showDepartmentFilter={isAdmin}
      showAssigneeFilter={isAdmin || isDeptHead}
      exportQuery={exportQuery}
    />
  );
}
