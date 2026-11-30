import type { DatePreset, InsightFilters, InsightSection } from '@/services/insights';
import { INSIGHT_SECTIONS } from '@/services/insights';

export const DATE_PRESET_OPTIONS: { value: DatePreset; label: string }[] = [
  { value: 'last_7_days', label: 'Last 7 days' },
  { value: 'last_30_days', label: 'Last 30 days' },
  { value: 'last_90_days', label: 'Last 90 days' },
  { value: 'this_month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'this_quarter', label: 'This quarter' },
  { value: 'year_to_date', label: 'Year to date' },
  { value: 'last_12_months', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom range' },
];

export const GRANULARITY_OPTIONS = [
  { value: 'auto', label: 'Auto interval' },
  { value: 'day', label: 'Daily' },
  { value: 'week', label: 'Weekly' },
  { value: 'month', label: 'Monthly' },
];

export const PRIORITY_OPTIONS = [
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export const STATUS_OPTIONS = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'pending', label: 'Pending' },
  { value: 'transferred', label: 'Transferred' },
  { value: 'escalated', label: 'Escalated' },
  { value: 'defaulted', label: 'Defaulted' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
  { value: 'rejected', label: 'Rejected' },
];

export const SECTION_META: Record<InsightSection, { label: string; description: string }> = {
  kpis: { label: 'Headline KPIs', description: 'Volume, resolution, SLA and backlog with period-over-period change' },
  trend: { label: 'Volume & SLA trend', description: 'Created vs resolved over time, with SLA compliance' },
  status: { label: 'Tickets by status', description: 'Where tickets created in the period are now' },
  priority: { label: 'Priority breakdown', description: 'Volume, breaches and resolution time per priority' },
  departments: { label: 'Department scorecard', description: 'Every department side by side' },
  requestTypes: { label: 'Top request types', description: 'What people ask for most' },
  agents: { label: 'Agent performance', description: 'Workload, throughput and SLA per assignee' },
  requestors: { label: 'Top requestors', description: 'Who raises the most tickets' },
  heatmap: { label: 'Demand heatmap', description: 'When tickets arrive — day of week × hour' },
  backlog: { label: 'Backlog aging', description: 'How long open tickets have been waiting' },
  transfers: { label: 'Transfer flows', description: 'Tickets moved between departments' },
  utilities: { label: 'Utility requests', description: 'Bookings, approvals and most-requested utilities' },
  payments: { label: 'Payments', description: 'Disbursements initiated from tickets' },
  users: { label: 'People & adoption', description: 'Accounts, roles and active usage' },
  breaches: { label: 'Worst SLA breaches', description: 'Tickets furthest past their deadline' },
};

export const ALL_SECTIONS: InsightSection[] = [...INSIGHT_SECTIONS];

export const DEFAULT_FILTERS: InsightFilters = {
  datePreset: 'last_30_days',
  granularity: 'auto',
  sections: ALL_SECTIONS,
};

/** Categorical series colours — fixed order, from the validated palette in tokens.css. */
export const SERIES = {
  created: 'var(--series-1)',
  resolved: 'var(--series-3)',
  breached: 'var(--series-8)',
  compliance: 'var(--series-1)',
  amount: 'var(--series-1)',
  single: 'var(--series-1)',
};

export const DOW_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
