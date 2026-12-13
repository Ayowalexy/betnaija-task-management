import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { useAuthStore } from '../store/authStore';
import { useTicketStore } from '../store/ticketStore';
import { queryTickets } from '../services/tickets';
import { useDebounce } from '../hooks/useDebounce';
import { useTicketFilters } from '../features/tickets/hooks/useTicketFilters';
import { TicketList } from '../features/tickets/components/TicketList';
import { EXPORT_ROW_LIMIT, toTicketExport } from '../features/tickets/exportTickets';

const PAGE_SIZE = 25;

/** A `YYYY-MM-DD` date input as the start (or end) of that day in the user's own timezone. */
function dayBoundary(date: string | null, end: boolean): string | undefined {
  if (!date) return undefined;
  const d = new Date(`${date}T${end ? '23:59:59.999' : '00:00:00'}`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

export function TicketListPage(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const tickets = useTicketStore((s) => s.tickets);
  const { filters, page, sortBy, sortOrder } = useTicketFilters();
  const search = useDebounce(filters.search.trim().replace(/^#/, ''), 300);

  const isAdmin = currentUser?.role === 'root_admin';
  const isDeptHead = currentUser?.role === 'dept_head';
  // Same visibility as the API: an admin sees everything; everyone else sees their own
  // department's tickets plus any ticket they raised or are assigned to elsewhere.
  const title = isAdmin ? 'All Tickets' : 'Department Tickets';

  const { departmentIds, statuses, priorities, assigneeId, dateFrom, dateTo, slaBreachedFrom, slaBreachedTo } = filters;

  // Filters, sort and page all come from the URL; the mock query mirrors GET /tickets.
  const query = useMemo(() => ({
    search: search || undefined,
    // Only the root admin may filter by department; ignore a leftover param for anyone else.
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
  }), [search, isAdmin, departmentIds, statuses, priorities, assigneeId, dateFrom, dateTo, slaBreachedFrom, slaBreachedTo, sortBy, sortOrder]);

  const result = useMemo(() => queryTickets(tickets, currentUser, { ...query, page, limit: PAGE_SIZE }), [tickets, currentUser, query, page]);

  // The export takes the same filters and sort, minus paging: every matching ticket (root admin only).
  const exportTickets = isAdmin
    ? () => {
        const all = queryTickets(tickets, currentUser, { ...query, page: 1, limit: EXPORT_ROW_LIMIT });
        return toTicketExport(all.data, all.total);
      }
    : undefined;

  return (
    <TicketList
      title={title}
      tickets={result.data}
      total={result.total}
      pageSize={PAGE_SIZE}
      showDepartmentFilter={isAdmin}
      showAssigneeFilter={isAdmin || isDeptHead}
      exportTickets={exportTickets}
    />
  );
}
