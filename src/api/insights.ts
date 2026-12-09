import { apiGet } from '../lib/apiClient';
import type { TicketExport } from './tickets';

export type DatePreset =
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'year_to_date'
  | 'last_12_months'
  | 'custom';

export type Granularity = 'auto' | 'day' | 'week' | 'month';

export const INSIGHT_SECTIONS = [
  'kpis',
  'trend',
  'status',
  'priority',
  'departments',
  'requestTypes',
  'agents',
  'requestors',
  'heatmap',
  'backlog',
  'transfers',
  'utilities',
  'users',
  'breaches',
] as const;
export type InsightSection = (typeof INSIGHT_SECTIONS)[number];

/** Never returned to department heads — the API strips these for them. */
export const ORG_ONLY_SECTIONS: InsightSection[] = ['departments', 'requestors', 'breaches', 'users'];

export interface InsightFilters {
  datePreset: DatePreset;
  dateFrom?: string;
  dateTo?: string;
  departmentIds?: string[];
  priorities?: string[];
  statuses?: string[];
  requestTypeIds?: string[];
  granularity?: Granularity;
  sections: InsightSection[];
}

export interface InsightKpis {
  ticketsCreated: number;
  ticketsResolved: number;
  ticketsClosed: number;
  ticketsRejected: number;
  slaBreaches: number;
  slaComplianceRate: number | null;
  avgResolutionHours: number | null;
  medianResolutionHours: number | null;
  p90ResolutionHours: number | null;
  openBacklog: number;
  escalatedNow: number;
  unassignedNow: number;
  transfers: number;
  resolutionRate: number | null;
}

export interface LabelValue {
  label: string;
  value: number;
}

export interface TrendPoint {
  bucket: string;
  created: number;
  resolved: number;
  breached: number;
  complianceRate: number | null;
  avgResolutionHours: number | null;
}

export interface PriorityRow extends LabelValue {
  breached: number;
  avgResolutionHours: number | null;
  complianceRate: number | null;
}

export interface DepartmentRow {
  departmentId: string;
  department: string;
  created: number;
  resolved: number;
  open: number;
  breached: number;
  escalated: number;
  rejected: number;
  avgResolutionHours: number | null;
  complianceRate: number | null;
}

export interface RequestTypeRow {
  requestType: string;
  requestTypeId: string | null;
  department: string | null;
  count: number;
  breached: number;
  avgResolutionHours: number | null;
}

export interface AgentRow {
  userId: string;
  name: string;
  department: string | null;
  assigned: number;
  resolved: number;
  open: number;
  breached: number;
  avgResolutionHours: number | null;
  complianceRate: number | null;
}

export interface RequestorRow {
  userId: string;
  name: string;
  department: string | null;
  ticketCount: number;
}

export interface HeatCell {
  dow: number;
  hour: number;
  count: number;
}

export interface TransferRow {
  from: string;
  to: string;
  count: number;
}

export interface BreachRow {
  ticketId: string;
  title: string;
  priority: string;
  status: string;
  department: string;
  assignee: string | null;
  deadline: string;
  hoursOverdue: number | null;
}

export interface InsightsData {
  range: {
    from: string;
    to: string;
    previousFrom: string;
    previousTo: string;
    granularity: 'day' | 'week' | 'month';
    timezone: string;
  };
  sections: InsightSection[];
  kpis: InsightKpis;
  previous: InsightKpis;
  trend?: TrendPoint[];
  status?: LabelValue[];
  priority?: PriorityRow[];
  departments?: DepartmentRow[];
  requestTypes?: RequestTypeRow[];
  agents?: AgentRow[];
  requestors?: RequestorRow[];
  heatmap?: HeatCell[];
  backlog?: { overdue: number; buckets: LabelValue[] };
  transfers?: TransferRow[];
  utilities?: {
    total: number;
    pending: number;
    approvalRate: number | null;
    byStatus: LabelValue[];
    byUtility: { utility: string; count: number; approved: number; rejected: number; pending: number }[];
  };
  payments?: {
    count: number;
    completedAmount: number;
    pendingAmount: number;
    failedCount: number;
    currency: string;
    byStatus: (LabelValue & { amount: number })[];
    byMethod: (LabelValue & { amount: number })[];
    trend: { bucket: string; amount: number; count: number }[];
  };
  users?: {
    total: number;
    active: number;
    suspended: number;
    activeInPeriod: number;
    joinedInPeriod: number;
    byRole: LabelValue[];
    byDepartment: LabelValue[];
  };
  breaches?: BreachRow[];
  generatedAt: string;
}

/** Serialises filters into the API's query-string form (arrays → comma-separated). */
export function toInsightParams(f: Partial<InsightFilters>): Record<string, string> {
  const params: Record<string, string> = {};
  if (f.datePreset) params.datePreset = f.datePreset;
  if (f.datePreset === 'custom') {
    if (f.dateFrom) params.dateFrom = f.dateFrom;
    if (f.dateTo) params.dateTo = f.dateTo;
  }
  if (f.departmentIds?.length) params.departmentIds = f.departmentIds.join(',');
  if (f.priorities?.length) params.priorities = f.priorities.join(',');
  if (f.statuses?.length) params.statuses = f.statuses.join(',');
  if (f.requestTypeIds?.length) params.requestTypeIds = f.requestTypeIds.join(',');
  if (f.granularity && f.granularity !== 'auto') params.granularity = f.granularity;
  if (f.sections?.length) params.sections = f.sections.join(',');
  return params;
}

export const insightsApi = {
  get: (filters: Partial<InsightFilters>, signal?: AbortSignal): Promise<InsightsData> =>
    apiGet<InsightsData>('/analytics/insights', { params: toInsightParams(filters), signal }),
  /** Every ticket created in the period that matches the filters (for the Excel export). */
  tickets: (filters: Partial<InsightFilters>): Promise<TicketExport> => {
    const { sections: _sections, granularity: _granularity, ...rest } = filters;
    return apiGet<TicketExport>('/analytics/tickets', { params: toInsightParams(rest) });
  },
};
