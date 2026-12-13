import type { InsightSection, InsightsData } from '@/services/insights';
import type { TicketExport } from '@/features/tickets/exportTickets';
import { ticketSheetRows, TICKET_SHEET_COLS } from '@/features/tickets/exportTickets';
import { SECTION_META } from './constants';
import { humanize } from './format';

type Row = Record<string, string | number | null>;

function sheetsFor(data: InsightsData, sections: InsightSection[]): [string, Row[]][] {
  const out: [string, Row[]][] = [];
  const has = (s: InsightSection) => sections.includes(s);
  if (has('kpis')) {
    out.push([
      'KPIs',
      (Object.keys(data.kpis) as (keyof typeof data.kpis)[]).map((k) => ({
        Metric: humanize(k.replace(/([A-Z])/g, ' $1')),
        'This period': data.kpis[k],
        'Previous period': data.previous[k],
      })),
    ]);
  }
  if (has('trend') && data.trend) {
    out.push(['Trend', data.trend.map((t) => ({
      Period: t.bucket, Created: t.created, Resolved: t.resolved, Breached: t.breached,
      'SLA compliance %': t.complianceRate, 'Avg resolution (h)': t.avgResolutionHours,
    }))]);
  }
  if (has('status') && data.status) out.push(['Status', data.status.map((s) => ({ Status: humanize(s.label), Tickets: s.value }))]);
  if (has('priority') && data.priority) {
    out.push(['Priority', data.priority.map((p) => ({
      Priority: humanize(p.label), Tickets: p.value, Breached: p.breached,
      'Avg resolution (h)': p.avgResolutionHours, 'SLA compliance %': p.complianceRate,
    }))]);
  }
  if (has('departments') && data.departments) {
    out.push(['Departments', data.departments.map((d) => ({
      Department: d.department, Created: d.created, Resolved: d.resolved, 'Open now': d.open, Breached: d.breached,
      Escalated: d.escalated, Rejected: d.rejected, 'Avg resolution (h)': d.avgResolutionHours, 'SLA compliance %': d.complianceRate,
    }))]);
  }
  if (has('agents') && data.agents) {
    out.push(['Agents', data.agents.map((a) => ({
      Assignee: a.name, Department: a.department, Assigned: a.assigned, Resolved: a.resolved, 'Open now': a.open,
      Breached: a.breached, 'Avg resolution (h)': a.avgResolutionHours, 'SLA compliance %': a.complianceRate,
    }))]);
  }
  if (has('requestTypes') && data.requestTypes) {
    out.push(['Request types', data.requestTypes.map((r) => ({
      'Request type': r.requestType, Department: r.department, Tickets: r.count, Breached: r.breached, 'Avg resolution (h)': r.avgResolutionHours,
    }))]);
  }
  if (has('requestors') && data.requestors) out.push(['Requestors', data.requestors.map((r) => ({ Name: r.name, Department: r.department, Tickets: r.ticketCount }))]);
  if (has('backlog') && data.backlog) out.push(['Backlog', data.backlog.buckets.map((b) => ({ Age: b.label, 'Open tickets': b.value }))]);
  if (has('transfers') && data.transfers) out.push(['Transfers', data.transfers.map((t) => ({ From: t.from, To: t.to, Transfers: t.count }))]);
  if (has('heatmap') && data.heatmap) out.push(['Heatmap', data.heatmap.map((h) => ({ 'Day (0=Sun)': h.dow, Hour: h.hour, Tickets: h.count }))]);
  if (has('utilities') && data.utilities) {
    out.push(['Utilities', data.utilities.byUtility.map((u) => ({ Utility: u.utility, Requests: u.count, Approved: u.approved, Rejected: u.rejected, Pending: u.pending }))]);
  }
  if (has('users') && data.users) {
    out.push(['Users', [
      ...data.users.byRole.map((r) => ({ Group: 'Role', Name: r.label, Users: r.value })),
      ...data.users.byDepartment.map((d) => ({ Group: 'Department', Name: d.label, Users: d.value })),
    ]]);
  }
  if (has('breaches') && data.breaches) {
    out.push(['SLA breaches', data.breaches.map((b) => ({
      Ticket: b.title, Department: b.department, Assignee: b.assignee, Priority: b.priority, Status: b.status, 'Hours over': b.hoursOverdue,
    }))]);
  }
  return out;
}

/**
 * Downloads an .xlsx with an overview sheet, one sheet per included section, and a "Tickets"
 * sheet listing every ticket created in the period (same filters as the charts).
 */
export async function exportInsightsWorkbook(
  data: InsightsData,
  sections: InsightSection[],
  title: string,
  tickets: TicketExport,
): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const overview: Row[] = [
    { Field: 'Report', Value: title },
    { Field: 'Period from', Value: data.range.from.slice(0, 10) },
    { Field: 'Period to (exclusive)', Value: data.range.to.slice(0, 10) },
    { Field: 'Interval', Value: data.range.granularity },
    { Field: 'Generated', Value: new Date(data.generatedAt).toLocaleString() },
    { Field: 'Sections', Value: sections.map((s) => SECTION_META[s].label).join(', ') },
    {
      Field: 'Tickets in period',
      Value: tickets.truncated ? `${tickets.rows.length} of ${tickets.total} (limit reached)` : tickets.rows.length,
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(overview), 'Overview');
  for (const [name, rows] of sheetsFor(data, sections)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ Note: 'No data' }]), name.slice(0, 31));
  }
  const ticketSheet = XLSX.utils.json_to_sheet(tickets.rows.length ? ticketSheetRows(tickets.rows) : [{ Note: 'No tickets in this period' }]);
  ticketSheet['!cols'] = TICKET_SHEET_COLS;
  XLSX.utils.book_append_sheet(wb, ticketSheet, 'Tickets');
  const safe = title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'report';
  XLSX.writeFile(wb, `${safe}-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
