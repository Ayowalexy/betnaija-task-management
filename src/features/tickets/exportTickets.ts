import { format } from 'date-fns';
import type { TicketExport, TicketExportRow } from '@/api/tickets';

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
