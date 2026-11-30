import type { ReactElement } from 'react';
import type { InsightKpis, InsightSection, InsightsData } from '@/services/insights';
import { KpiGrid } from './widgets/KpiGrid';
import { TrendCharts } from './widgets/TrendCharts';
import { PriorityTable, StatusChart } from './widgets/Distributions';
import { AgentTable, BreachesTable, DepartmentTable, RequestorTable, RequestTypeTable, TransfersTable } from './widgets/Tables';
import { Heatmap } from './widgets/Heatmap';
import { BacklogChart, UsersPanel, UtilitiesPanel } from './widgets/Panels';
import styles from './Insights.module.css';

interface InsightsViewProps {
  data: InsightsData;
  /** Sections to render, in display order. Sections absent from `data` are skipped. */
  sections: InsightSection[];
  /** Dept-head framing: "Team performance" instead of "Agent performance", no department columns. */
  departmentScoped?: boolean;
  onOpenTicket?: (ticketId: string) => void;
  /** KPI tiles to show (defaults to all). */
  kpiKeys?: (keyof InsightKpis)[];
  trendVariant?: 'full' | 'volume';
}

/** Renders a set of insight sections from one InsightsData payload — shared by the dashboard, saved reports and public share links. */
export function InsightsView({ data, sections, departmentScoped = false, onOpenTicket, kpiKeys, trendVariant = 'full' }: InsightsViewProps): ReactElement {
  const has = (s: InsightSection) => sections.includes(s);
  const g = data.range.granularity;
  return (
    <div className={styles.grid}>
      {has('kpis') && <KpiGrid kpis={data.kpis} previous={data.previous} keys={kpiKeys} />}
      {has('trend') && data.trend && <TrendCharts trend={data.trend} granularity={g} variant={trendVariant} />}
      {has('status') && data.status && <StatusChart data={data.status} />}
      {has('priority') && data.priority && <PriorityTable data={data.priority} />}
      {has('departments') && data.departments && <DepartmentTable data={data.departments} />}
      {has('agents') && data.agents && (
        <AgentTable data={data.agents} title={departmentScoped ? 'Team performance' : 'Agent performance'} />
      )}
      {has('requestTypes') && data.requestTypes && <RequestTypeTable data={data.requestTypes} showDepartment={!departmentScoped} />}
      {has('backlog') && data.backlog && <BacklogChart backlog={data.backlog} />}
      {has('requestors') && data.requestors && <RequestorTable data={data.requestors} />}
      {has('transfers') && data.transfers && <TransfersTable data={data.transfers} />}
      {has('heatmap') && data.heatmap && <Heatmap data={data.heatmap} timezone={data.range.timezone} />}
      {has('utilities') && data.utilities && <UtilitiesPanel data={data.utilities} />}
      {has('users') && data.users && <UsersPanel data={data.users} />}
      {has('breaches') && data.breaches && <BreachesTable data={data.breaches} onOpen={onOpenTicket} />}
    </div>
  );
}
