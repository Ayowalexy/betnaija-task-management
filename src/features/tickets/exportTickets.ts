import { format } from 'date-fns';
import type { Ticket, TicketPriority } from '@/types/index';
import { getDeptById } from '@/mocks/departments';
import { getUserById } from '@/mocks/users';
import { slaDeadline, TERMINAL_STATUSES } from '@/services/tickets';

/** Same shape as GET /tickets/export on the API build. */
export interface TicketExportRow {
  id: string;
  title: string;
  status: string;
  priority: TicketPriority;
  priorityConfirmed: boolean;
  departmentName: string | null;
  requestTypeName: string | null;
  requestorName: string | null;
  requestorEmail: string | null;
  assigneeName: string | null;
  slaStatus: string | null;
  createdAt: string;
  slaResponseDeadline: string | null;
  slaResolutionDeadline: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  tags: string[];
}

export interface TicketExport {
  rows: TicketExportRow[];
  total: number;
  truncated: boolean;
}

/** The API caps one export at this many rows. */
export const EXPORT_ROW_LIMIT = 10000;

/** Mock tickets as export rows: names, emails and SLA deadlines resolved from the mock data. */
export function toTicketExport(tickets: Ticket[], total = tickets.length): TicketExport {
  const rows = tickets.slice(0, EXPORT_ROW_LIMIT).map((t): TicketExportRow => {
    const dept = getDeptById(t.departmentId);
    const rt = t.requestType ? dept?.requestTypes.find((r) => r.id === t.requestType?.id) : undefined;
    const responseMs = rt?.sla.responseTimeMs ?? dept?.sla.responseTimeMs;
    const resolution = slaDeadline(t);
    const requestor = getUserById(t.requestorId);
    const doneAt = t.resolvedAt ?? t.closedAt;
    const slaStatus =
      resolution === null ? null
        : doneAt ? (new Date(doneAt).getTime() <= resolution ? 'met' : 'breached')
        : TERMINAL_STATUSES.includes(t.status) ? null
        : resolution < Date.now() ? 'breached' : 'on_track';
    return {
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      priorityConfirmed: t.priorityConfirmed !== false,
      departmentName: dept?.name ?? null,
      requestTypeName: t.requestType?.name ?? null,
      requestorName: requestor?.name ?? null,
      requestorEmail: requestor?.email ?? null,
      assigneeName: t.assigneeId ? getUserById(t.assigneeId)?.name ?? null : null,
      slaStatus,
      createdAt: t.createdAt,
      slaResponseDeadline: responseMs !== undefined ? new Date(new Date(t.createdAt).getTime() + responseMs).toISOString() : null,
      slaResolutionDeadline: resolution !== null ? new Date(resolution).toISOString() : null,
      resolvedAt: t.resolvedAt,
      closedAt: t.closedAt,
      tags: t.tags ?? [],
    };
  });
  return { rows, total, truncated: total > rows.length };
}

const when = (iso: string | null) => (iso ? format(new Date(iso), 'yyyy-MM-dd HH:mm') : '');
const label = (v: string | null) => (v ? v.charAt(0).toUpperCase() + v.slice(1).replace(/_/g, ' ') : '');

/** One spreadsheet row per ticket. Shared by the All Tickets export and the Insights "Tickets" sheet. */
export function ticketSheetRows(rows: TicketExportRow[]): Record<string, string>[] {
  return rows.map((t) => ({
    Reference: `#${t.id.slice(0, 8).toUpperCase()}`,
    Title: t.title,
    Status: label(t.status),
    Priority: t.priorityConfirmed ? label(t.priority) : 'Awaiting priority',
    Department: t.departmentName ?? '',
    'Request type': t.requestTypeName ?? '',
    Requestor: t.requestorName ?? '',
    'Requestor email': t.requestorEmail ?? '',
    Assignee: t.assigneeName ?? 'Unassigned',
    'SLA status': label(t.slaStatus),
    Created: when(t.createdAt),
    'Response due': when(t.slaResponseDeadline),
    'Resolution due': when(t.slaResolutionDeadline),
    Resolved: when(t.resolvedAt),
    Closed: when(t.closedAt),
    Tags: t.tags.join(', '),
    'Ticket ID': t.id,
  }));
}

/** Column widths that keep the sheet readable without resizing. */
export const TICKET_SHEET_COLS = [10, 48, 12, 16, 18, 24, 22, 30, 22, 12, 17, 17, 17, 17, 17, 24, 38].map((wch) => ({ wch }));

/** Downloads "All Tickets" as .xlsx: a Filters sheet describing the selection, then the tickets. */
export async function exportTicketsWorkbook(data: TicketExport, filterSummary: [string, string][]): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const about = [
    { Field: 'Export', Value: 'All tickets' },
    { Field: 'Generated', Value: format(new Date(), 'yyyy-MM-dd HH:mm') },
    { Field: 'Tickets', Value: data.truncated ? `${data.rows.length} of ${data.total} (limit reached; narrow the filters)` : String(data.rows.length) },
    ...filterSummary.map(([Field, Value]) => ({ Field, Value })),
  ];
  const aboutSheet = XLSX.utils.json_to_sheet(about);
  aboutSheet['!cols'] = [{ wch: 14 }, { wch: 60 }];
  XLSX.utils.book_append_sheet(wb, aboutSheet, 'Filters');
  const sheet = XLSX.utils.json_to_sheet(data.rows.length ? ticketSheetRows(data.rows) : [{ Note: 'No tickets match these filters' }]);
  sheet['!cols'] = TICKET_SHEET_COLS;
  XLSX.utils.book_append_sheet(wb, sheet, 'Tickets');
  XLSX.writeFile(wb, `tickets-${format(new Date(), 'yyyy-MM-dd')}.xlsx`);
}
