/**
 * MOCK insights service — computes analytics in the browser from the synthetic dataset in
 * mocks/insightsDataset.ts. Same call signature and response shape as the real
 * GET /analytics/insights on feat/reports-audit-admin, so the UI is identical on both branches.
 */
import { startOfWeek, startOfMonth, startOfDay, addDays, addWeeks, addMonths, format } from 'date-fns';
import { DEPARTMENTS } from '@/mocks/departments';
import { USERS } from '@/mocks/users';
import { getInsightsDataset } from '@/mocks/insightsDataset';
import type { SynthTicket } from '@/mocks/insightsDataset';
import { useAuthStore } from '@/store/authStore';
import { useUserStore } from '@/store/userStore';
import { INSIGHT_SECTIONS, ORG_ONLY_SECTIONS } from './insightsTypes';
import type { TicketExport, TicketExportRow } from '@/features/tickets/exportTickets';
import { EXPORT_ROW_LIMIT } from '@/features/tickets/exportTickets';
import type {
  InsightFilters,
  InsightKpis,
  InsightSection,
  InsightsData,
  LabelValue,
} from './insightsTypes';

export * from './insightsTypes';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const TZ = 'Africa/Lagos';
const TERMINAL = new Set(['resolved', 'closed', 'rejected']);

type Granularity = 'day' | 'week' | 'month';

// ── Range helpers (same rules as the backend) ────────────────────────────────

export function resolveRange(f: Partial<InsightFilters>): { from: Date; to: Date } {
  const now = new Date();
  const tomorrow = addDays(startOfDay(now), 1);
  switch (f.datePreset) {
    case 'last_7_days': return { from: addDays(tomorrow, -7), to: tomorrow };
    case 'last_90_days': return { from: addDays(tomorrow, -90), to: tomorrow };
    case 'this_month': return { from: startOfMonth(now), to: tomorrow };
    case 'last_month': return { from: startOfMonth(addMonths(now, -1)), to: startOfMonth(now) };
    case 'this_quarter': return { from: new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1), to: tomorrow };
    case 'year_to_date': return { from: new Date(now.getFullYear(), 0, 1), to: tomorrow };
    case 'last_12_months': return { from: addDays(addMonths(startOfDay(now), -12), 1), to: tomorrow };
    case 'custom':
      if (f.dateFrom && f.dateTo) {
        return { from: startOfDay(new Date(`${f.dateFrom}T00:00:00`)), to: addDays(startOfDay(new Date(`${f.dateTo}T00:00:00`)), 1) };
      }
      return { from: addDays(tomorrow, -30), to: tomorrow };
    default:
      return { from: addDays(tomorrow, -30), to: tomorrow };
  }
}

function pickGranularity(from: Date, to: Date, requested?: string): Granularity {
  if (requested === 'day' || requested === 'week' || requested === 'month') return requested;
  const days = (to.getTime() - from.getTime()) / DAY;
  return days <= 31 ? 'day' : days <= 180 ? 'week' : 'month';
}

function bucketStart(ms: number, g: Granularity): Date {
  const d = new Date(ms);
  return g === 'month' ? startOfMonth(d) : g === 'week' ? startOfWeek(d, { weekStartsOn: 1 }) : startOfDay(d);
}

function buckets(from: Date, to: Date, g: Granularity): Date[] {
  const out: Date[] = [];
  const step = g === 'month' ? (d: Date) => addMonths(d, 1) : g === 'week' ? (d: Date) => addWeeks(d, 1) : (d: Date) => addDays(d, 1);
  for (let d = bucketStart(from.getTime(), g); d < to; d = step(d)) out.push(d);
  return out;
}

const key = (d: Date) => format(d, 'yyyy-MM-dd');
const r1 = (v: number | null) => (v === null || Number.isNaN(v) ? null : Math.round(v * 10) / 10);
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
function pct(xs: number[], p: number): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const idx = (s.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  return s[lo] + (s[hi] - s[lo]) * (idx - lo);
}

const isBreach = (t: SynthTicket, now: number) =>
  (t.resolvedAt !== null && t.resolvedAt > t.slaDeadline) || (t.resolvedAt === null && !TERMINAL.has(t.status) && now > t.slaDeadline);
const resHours = (t: SynthTicket) => (t.resolvedAt! - t.createdAt) / HOUR;
const inRange = (ms: number | null, from: Date, to: Date) => ms !== null && ms >= from.getTime() && ms < to.getTime();

// ── Core ─────────────────────────────────────────────────────────────────────

function computeKpis(all: SynthTicket[], f: Partial<InsightFilters>, from: Date, to: Date, transfers: number, now: number): InsightKpis {
  const dims = dimFilter(f, false);
  const withStatus = dimFilter(f, true);
  const created = all.filter((t) => inRange(t.createdAt, from, to) && withStatus(t));
  const resolved = all.filter((t) => inRange(t.resolvedAt, from, to) && dims(t));
  const inSla = resolved.filter((t) => t.resolvedAt! <= t.slaDeadline);
  const open = all.filter((t) => !TERMINAL.has(t.status) && dims(t));
  const hours = resolved.map(resHours);
  return {
    ticketsCreated: created.length,
    ticketsResolved: resolved.length,
    ticketsClosed: all.filter((t) => inRange(t.closedAt, from, to) && dims(t)).length,
    ticketsRejected: all.filter((t) => inRange(t.createdAt, from, to) && t.status === 'rejected' && dims(t)).length,
    slaBreaches: created.filter((t) => isBreach(t, now)).length,
    slaComplianceRate: resolved.length ? r1((100 * inSla.length) / resolved.length) : null,
    avgResolutionHours: r1(avg(hours)),
    medianResolutionHours: r1(pct(hours, 0.5)),
    p90ResolutionHours: r1(pct(hours, 0.9)),
    openBacklog: open.length,
    escalatedNow: open.filter((t) => t.status === 'escalated').length,
    unassignedNow: open.filter((t) => !t.assigneeId).length,
    transfers,
    resolutionRate: created.length ? r1((100 * resolved.length) / created.length) : null,
  };
}

function dimFilter(f: Partial<InsightFilters>, includeStatus: boolean) {
  return (t: SynthTicket) =>
    (!f.departmentIds?.length || f.departmentIds.includes(t.departmentId)) &&
    (!f.priorities?.length || f.priorities.includes(t.priority)) &&
    (!includeStatus || !f.statuses?.length || f.statuses.includes(t.status)) &&
    (!f.requestTypeIds?.length || (t.requestTypeId !== null && f.requestTypeIds.includes(t.requestTypeId)));
}

const deptName = (id: string) => DEPARTMENTS.find((d) => d.id === id)?.name ?? id;
const userName = (id: string) => USERS.find((u) => u.id === id)?.name ?? id;
const userDept = (id: string) => {
  const u = USERS.find((x) => x.id === id);
  return u?.departmentId ? deptName(u.departmentId) : null;
};

function countBy<T>(xs: T[], k: (x: T) => string): LabelValue[] {
  const m = new Map<string, number>();
  xs.forEach((x) => m.set(k(x), (m.get(k(x)) ?? 0) + 1));
  return [...m.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
}

export function computeInsights(filters: Partial<InsightFilters>): InsightsData {
  const ds = getInsightsDataset();
  const now = Date.now();
  const { from, to } = resolveRange(filters);
  const span = to.getTime() - from.getTime();
  const prevFrom = new Date(from.getTime() - span);
  const g = pickGranularity(from, to, filters.granularity);
  const wanted = new Set<InsightSection>(filters.sections?.length ? filters.sections : [...INSIGHT_SECTIONS]);
  const want = (s: InsightSection) => wanted.has(s);
  const f = filters;
  const T = ds.tickets;
  const withStatus = dimFilter(f, true);
  const dims = dimFilter(f, false);

  const deptMatch = (id: string) => !f.departmentIds?.length || f.departmentIds.includes(id);
  const transfersIn = (a: Date, b: Date) =>
    ds.transfers.filter((x) => inRange(x.at, a, b) && (deptMatch(x.fromDeptId) || deptMatch(x.toDeptId)));

  const created = T.filter((t) => inRange(t.createdAt, from, to) && withStatus(t));
  const resolved = T.filter((t) => inRange(t.resolvedAt, from, to) && dims(t));

  const data: InsightsData = {
    range: { from: from.toISOString(), to: to.toISOString(), previousFrom: prevFrom.toISOString(), previousTo: from.toISOString(), granularity: g, timezone: TZ },
    sections: [...wanted],
    kpis: computeKpis(T, f, from, to, transfersIn(from, to).length, now),
    previous: computeKpis(T, f, prevFrom, from, transfersIn(prevFrom, from).length, now),
    generatedAt: new Date().toISOString(),
  };

  if (want('trend')) {
    data.trend = buckets(from, to, g).map((b) => {
      const k = key(b);
      const c = created.filter((t) => key(bucketStart(t.createdAt, g)) === k);
      const r = resolved.filter((t) => key(bucketStart(t.resolvedAt!, g)) === k);
      return {
        bucket: k,
        created: c.length,
        resolved: r.length,
        breached: c.filter((t) => isBreach(t, now)).length,
        complianceRate: r.length ? r1((100 * r.filter((t) => t.resolvedAt! <= t.slaDeadline).length) / r.length) : null,
        avgResolutionHours: r1(avg(r.map(resHours))),
      };
    });
  }
  if (want('status')) data.status = countBy(created, (t) => t.status);
  if (want('priority')) {
    data.priority = (['critical', 'high', 'medium', 'low'] as const)
      .map((p) => {
        const c = created.filter((t) => t.priority === p);
        const r = resolved.filter((t) => t.priority === p);
        return {
          label: p,
          value: c.length,
          breached: c.filter((t) => isBreach(t, now)).length,
          avgResolutionHours: r1(avg(r.map(resHours))),
          complianceRate: r.length ? r1((100 * r.filter((t) => t.resolvedAt! <= t.slaDeadline).length) / r.length) : null,
        };
      })
      .filter((row) => row.value > 0 || resolved.some((t) => t.priority === row.label));
  }
  if (want('departments')) {
    data.departments = DEPARTMENTS.filter((d) => deptMatch(d.id))
      .map((d) => {
        const inDept = (t: SynthTicket) => t.departmentId === d.id && dimFilter({ ...f, statuses: [] }, false)(t);
        const c = T.filter((t) => inRange(t.createdAt, from, to) && inDept(t));
        const r = T.filter((t) => inRange(t.resolvedAt, from, to) && inDept(t));
        const open = T.filter((t) => !TERMINAL.has(t.status) && inDept(t));
        return {
          departmentId: d.id,
          department: d.name,
          created: c.length,
          resolved: r.length,
          open: open.length,
          breached: c.filter((t) => isBreach(t, now)).length,
          escalated: open.filter((t) => t.status === 'escalated').length,
          rejected: c.filter((t) => t.status === 'rejected').length,
          avgResolutionHours: r1(avg(r.map(resHours))),
          complianceRate: r.length ? r1((100 * r.filter((t) => t.resolvedAt! <= t.slaDeadline).length) / r.length) : null,
        };
      })
      .sort((a, b) => b.created - a.created);
  }
  if (want('requestTypes')) {
    const m = new Map<string, SynthTicket[]>();
    created.forEach((t) => {
      const k = `${t.requestTypeId ?? 'other'}|${t.departmentId}`;
      m.set(k, [...(m.get(k) ?? []), t]);
    });
    data.requestTypes = [...m.values()]
      .map((ts) => ({
        requestType: ts[0].requestTypeName,
        requestTypeId: ts[0].requestTypeId,
        department: deptName(ts[0].departmentId),
        count: ts.length,
        breached: ts.filter((t) => isBreach(t, now)).length,
        avgResolutionHours: r1(avg(ts.filter((t) => t.resolvedAt).map(resHours))),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);
  }
  if (want('agents')) {
    const ids = [...new Set(T.filter((t) => t.assigneeId && dims(t)).map((t) => t.assigneeId!))];
    data.agents = ids
      .map((id) => {
        const mine = T.filter((t) => t.assigneeId === id && dims(t));
        const c = mine.filter((t) => inRange(t.createdAt, from, to));
        const r = mine.filter((t) => inRange(t.resolvedAt, from, to));
        return {
          userId: id,
          name: userName(id),
          department: userDept(id),
          assigned: c.length,
          resolved: r.length,
          open: mine.filter((t) => !TERMINAL.has(t.status)).length,
          breached: c.filter((t) => isBreach(t, now)).length,
          avgResolutionHours: r1(avg(r.map(resHours))),
          complianceRate: r.length ? r1((100 * r.filter((t) => t.resolvedAt! <= t.slaDeadline).length) / r.length) : null,
        };
      })
      .filter((a) => a.assigned || a.resolved || a.open)
      .sort((a, b) => b.resolved - a.resolved || b.assigned - a.assigned)
      .slice(0, 20);
  }
  if (want('requestors')) {
    data.requestors = countBy(created, (t) => t.requestorId)
      .slice(0, 10)
      .map((r) => ({ userId: r.label, name: userName(r.label), department: userDept(r.label), ticketCount: r.value }));
  }
  if (want('heatmap')) {
    const m = new Map<string, number>();
    created.forEach((t) => {
      const d = new Date(t.createdAt);
      const k = `${d.getDay()}-${d.getHours()}`;
      m.set(k, (m.get(k) ?? 0) + 1);
    });
    data.heatmap = [...m.entries()].map(([k, count]) => {
      const [dow, hour] = k.split('-').map(Number);
      return { dow, hour, count };
    });
  }
  if (want('backlog')) {
    const open = T.filter((t) => !TERMINAL.has(t.status) && dims(t));
    const age = (t: SynthTicket) => (now - t.createdAt) / DAY;
    const band = (lo: number, hi: number) => open.filter((t) => age(t) >= lo && age(t) < hi).length;
    data.backlog = {
      overdue: open.filter((t) => now > t.slaDeadline).length,
      buckets: [
        { label: '< 1 day', value: band(0, 1) },
        { label: '1–3 days', value: band(1, 3) },
        { label: '3–7 days', value: band(3, 7) },
        { label: '1–2 weeks', value: band(7, 14) },
        { label: '2–4 weeks', value: band(14, 30) },
        { label: '> 30 days', value: band(30, Infinity) },
      ],
    };
  }
  if (want('transfers')) {
    data.transfers = countBy(transfersIn(from, to), (x) => `${x.fromDeptId}>${x.toDeptId}`)
      .slice(0, 10)
      .map((r) => {
        const [a, b] = r.label.split('>');
        return { from: deptName(a), to: deptName(b), count: r.value };
      });
  }
  if (want('utilities')) {
    const urs = ds.utilityRequests.filter((u) => inRange(u.createdAt, from, to) && deptMatch(u.departmentId));
    const byStatus = countBy(urs, (u) => u.status);
    const get = (s: string) => byStatus.find((x) => x.label === s)?.value ?? 0;
    const approved = get('approved') + get('completed');
    const decided = approved + get('rejected');
    const names = [...new Set(urs.map((u) => u.utilityName))];
    data.utilities = {
      total: urs.length,
      pending: get('pending'),
      approvalRate: decided ? r1((100 * approved) / decided) : null,
      byStatus,
      byUtility: names
        .map((n) => {
          const us = urs.filter((u) => u.utilityName === n);
          return {
            utility: n,
            count: us.length,
            approved: us.filter((u) => u.status === 'approved' || u.status === 'completed').length,
            rejected: us.filter((u) => u.status === 'rejected').length,
            pending: us.filter((u) => u.status === 'pending').length,
          };
        })
        .sort((a, b) => b.count - a.count),
    };
  }
  if (want('users')) {
    const users = useUserStore.getState().users.filter((u) => u.status !== 'removed' && (!f.departmentIds?.length || (u.departmentId && f.departmentIds.includes(u.departmentId))));
    const activeIn = users.filter((u) => T.some((t) => (t.requestorId === u.id || t.assigneeId === u.id) && inRange(t.createdAt, from, to)));
    data.users = {
      total: users.length,
      active: users.filter((u) => u.status === 'active').length,
      suspended: users.filter((u) => u.status === 'suspended').length,
      activeInPeriod: activeIn.length,
      joinedInPeriod: users.filter((u) => inRange(new Date(u.joinDate).getTime(), from, to)).length,
      byRole: countBy(users, (u) => u.role),
      byDepartment: countBy(users, (u) => (u.departmentId ? deptName(u.departmentId) : 'No department')),
    };
  }
  if (want('breaches')) {
    data.breaches = created
      .filter((t) => isBreach(t, now))
      .map((t) => ({
        ticketId: t.id,
        title: t.title,
        priority: t.priority,
        status: t.status,
        department: deptName(t.departmentId),
        assignee: t.assigneeId ? userName(t.assigneeId) : null,
        deadline: new Date(t.slaDeadline).toISOString(),
        hoursOverdue: r1(((t.resolvedAt ?? now) - t.slaDeadline) / HOUR),
      }))
      .sort((a, b) => (b.hoursOverdue ?? 0) - (a.hoursOverdue ?? 0))
      .slice(0, 15);
  }
  return data;
}

const delay = <T,>(v: T, ms = 250) => new Promise<T>((res) => setTimeout(() => res(v), ms));

/**
 * The mock counterpart of GET /analytics/tickets: every ticket created in the period that
 * matches the insight filters, from the same dataset as the charts (so it matches "Tickets created").
 */
export function computeTicketList(filters: Partial<InsightFilters>): TicketExport {
  const { from, to } = resolveRange(filters);
  const now = Date.now();
  const iso = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());
  const matched = getInsightsDataset()
    .tickets.filter((t) => inRange(t.createdAt, from, to) && dimFilter(filters, true)(t))
    .sort((a, b) => b.createdAt - a.createdAt);
  const rows = matched.slice(0, EXPORT_ROW_LIMIT).map((t): TicketExportRow => {
    const requestor = USERS.find((u) => u.id === t.requestorId);
    const done = t.resolvedAt ?? t.closedAt;
    return {
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      priorityConfirmed: true,
      departmentName: deptName(t.departmentId),
      requestTypeName: t.requestTypeName || null,
      requestorName: requestor?.name ?? null,
      requestorEmail: requestor?.email ?? null,
      assigneeName: t.assigneeId ? userName(t.assigneeId) : null,
      slaStatus: done !== null ? (done <= t.slaDeadline ? 'met' : 'breached') : TERMINAL.has(t.status) ? null : isBreach(t, now) ? 'breached' : 'on_track',
      createdAt: new Date(t.createdAt).toISOString(),
      slaResponseDeadline: null,
      slaResolutionDeadline: iso(t.slaDeadline),
      resolvedAt: iso(t.resolvedAt),
      closedAt: iso(t.closedAt),
      tags: [],
    };
  });
  return { rows, total: matched.length, truncated: matched.length > rows.length };
}

/** Same role scoping as the real endpoint: dept heads are locked to their own department. */
function scoped(filters: Partial<InsightFilters>): Partial<InsightFilters> {
  const user = useAuthStore.getState().currentUser;
  if (user?.role === 'dept_head' && user.departmentId) {
    const requested = filters.sections?.length ? filters.sections : [...INSIGHT_SECTIONS];
    return { ...filters, departmentIds: [user.departmentId], sections: requested.filter((s) => !ORG_ONLY_SECTIONS.includes(s)) };
  }
  return filters;
}

export const insightsApi = {
  /** Every ticket created in the period, for the Excel "Tickets" sheet. */
  tickets: (filters: Partial<InsightFilters>): Promise<TicketExport> => delay(computeTicketList(scoped(filters))),
  /**
   * Same role scoping as the real endpoint: dept heads are locked to their own department
   * and never receive the cross-department sections.
   */
  get: (filters: Partial<InsightFilters>, signal?: AbortSignal): Promise<InsightsData> => {
    const f = scoped(filters);
    const result = computeInsights(f);
    return delay(result).then((r) => {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      return r;
    });
  },
};
