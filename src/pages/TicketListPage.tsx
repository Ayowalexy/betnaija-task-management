import { useState, useEffect } from 'react';
import type { ReactElement } from 'react';
import type { Ticket } from '../types/index';
import { useAuthStore } from '../store/authStore';
import { ticketsApi } from '../api/tickets';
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

  const [state, setState] = useState({ tickets: [] as Ticket[], total: 0, loading: true, error: null as string | null });
  const { tickets, total, loading, error } = state;

  const isAdmin = currentUser?.role === 'root_admin';
  const isDeptHead = currentUser?.role === 'dept_head';
  // Visibility is enforced by the API: an admin sees everything; everyone else sees their own
  // department's tickets plus any ticket they raised or are assigned to elsewhere.
  const title = isAdmin ? 'All Tickets' : 'Department Tickets';

  const { departmentIds, statuses, priorities, assigneeId, dateFrom, dateTo, slaBreachedFrom, slaBreachedTo } = filters;
  const deptKey = departmentIds.join(',');
  const statusKey = statuses.join(',');
  const priorityKey = priorities.join(',');

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));

    ticketsApi.list({
      page,
      limit: PAGE_SIZE,
      search: search || undefined,
      // Only the root admin may filter by department; drop a leftover param for anyone else.
      departmentIds: isAdmin && deptKey ? deptKey.split(',') : undefined,
      statuses: statusKey ? (statusKey.split(',') as Ticket['status'][]) : undefined,
      priorities: priorityKey ? (priorityKey.split(',') as Ticket['priority'][]) : undefined,
      assigneeId: assigneeId ?? undefined,
      dateFrom: dayBoundary(dateFrom, false),
      dateTo: dayBoundary(dateTo, true),
      slaBreachedFrom: dayBoundary(slaBreachedFrom, false),
      slaBreachedTo: dayBoundary(slaBreachedTo, true),
      sortBy,
      sortOrder,
    })
      .then((res) => {
        if (!cancelled) setState({ tickets: res.data, total: res.total, loading: false, error: null });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState((s) => ({ ...s, loading: false, error: err instanceof Error && err.message ? err.message : 'Failed to load tickets' }));
        }
      });

    return () => { cancelled = true; };
  }, [page, search, isAdmin, deptKey, statusKey, priorityKey, assigneeId, dateFrom, dateTo, slaBreachedFrom, slaBreachedTo, sortBy, sortOrder]);

  return (
    <TicketList
      title={title}
      tickets={tickets}
      total={total}
      loading={loading}
      error={error}
      pageSize={PAGE_SIZE}
      showDepartmentFilter={isAdmin}
      showAssigneeFilter={isAdmin || isDeptHead}
    />
  );
}
