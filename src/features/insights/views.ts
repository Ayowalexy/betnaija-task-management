import type { InsightKpis, InsightSection } from '@/services/insights';
import type { UserRole } from '@/types/index';
import { ALL_SECTIONS } from './constants';

/**
 * What each role's analytics page shows. Deliberately different:
 *  - analyst    — the full, elaborate insights workspace (every section, every filter, reports)
 *  - root admin — an operational overview: headline numbers, volume, the department
 *                 scorecard and where SLAs are slipping
 *  - dept head  — their own department only: volume, SLA, backlog and their team's workload
 */
export interface InsightsView {
  title: string;
  subtitle: string;
  sections: InsightSection[];
  /** KPI tiles to show, in order. */
  kpis: (keyof InsightKpis)[];
  /** 'full' = volume + SLA compliance + resolution-time charts; 'volume' = volume chart only. */
  trend: 'full' | 'volume';
  filters: { departments: boolean; priority: boolean; status: boolean; interval: boolean };
  canSaveReports: boolean;
  /** Dept heads see "Team performance" framing and no department columns. */
  departmentScoped: boolean;
}

const ALL_KPIS: (keyof InsightKpis)[] = [
  'ticketsCreated', 'ticketsResolved', 'resolutionRate', 'slaComplianceRate', 'slaBreaches',
  'avgResolutionHours', 'medianResolutionHours', 'p90ResolutionHours', 'openBacklog',
  'unassignedNow', 'escalatedNow', 'transfers',
];

const ANALYST: InsightsView = {
  title: 'Platform Insights',
  subtitle: 'How the whole platform is performing — every department, ticket and booking',
  sections: ALL_SECTIONS,
  kpis: ALL_KPIS,
  trend: 'full',
  filters: { departments: true, priority: true, status: true, interval: true },
  canSaveReports: true,
  departmentScoped: false,
};

const ROOT_ADMIN: InsightsView = {
  title: 'Analytics',
  subtitle: 'Operational overview — volume, SLA and how each department is doing',
  sections: ['kpis', 'trend', 'departments', 'status', 'breaches'],
  kpis: ['ticketsCreated', 'ticketsResolved', 'slaComplianceRate', 'slaBreaches', 'avgResolutionHours', 'openBacklog'],
  trend: 'volume',
  filters: { departments: true, priority: true, status: false, interval: false },
  canSaveReports: false,
  departmentScoped: false,
};

const DEPT_HEAD: InsightsView = {
  title: 'Department Analytics',
  subtitle: 'Your department only — ticket volume, SLA, backlog and team workload',
  sections: ['kpis', 'trend', 'status', 'agents', 'backlog'],
  kpis: ['ticketsCreated', 'ticketsResolved', 'slaComplianceRate', 'avgResolutionHours', 'openBacklog', 'unassignedNow'],
  trend: 'volume',
  filters: { departments: false, priority: true, status: false, interval: false },
  canSaveReports: false,
  departmentScoped: true,
};

export function insightsViewFor(role: UserRole | undefined): InsightsView {
  if (role === 'analyst') return ANALYST;
  if (role === 'dept_head') return DEPT_HEAD;
  return ROOT_ADMIN;
}
