import { useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileSpreadsheet, Printer, Save, RefreshCw } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/index';
import { EmptyState } from '@/components/shared/EmptyState';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import { departmentsApi } from '@/services/departments';
import { ORG_ONLY_SECTIONS } from '@/services/insights';
import type { InsightFilters } from '@/services/insights';
import type { Department } from '@/types/index';
import { ALL_SECTIONS } from '../constants';
import { filtersFromSearch, filtersToSearch, isQueryable } from '../filterParams';
import { exportInsightsWorkbook } from '../exportWorkbook';
import { useInsights } from '../hooks/useInsights';
import { InsightFiltersBar } from './InsightFiltersBar';
import { InsightsView } from './InsightsView';
import { InsightsSkeleton } from './InsightsSkeleton';
import { ReportBuilderModal } from './reports/ReportBuilderModal';
import styles from './InsightsDashboard.module.css';

/**
 * The analytics experience for every role that has one:
 *  - analyst: org-wide insights as their home page
 *  - root admin: same, under /analytics
 *  - dept head: their own department only — the API strips cross-department sections
 */
export function InsightsDashboard(): ReactElement {
  const navigate = useNavigate();
  const { toast } = useToast();
  const role = useAuthStore((s) => s.currentUser?.role);
  const isDeptHead = role === 'dept_head';
  const canSaveReports = role === 'analyst' || role === 'root_admin';

  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => {
    const f = filtersFromSearch(searchParams);
    const sections = isDeptHead ? ALL_SECTIONS.filter((s) => !ORG_ONLY_SECTIONS.includes(s)) : ALL_SECTIONS;
    return { ...f, sections, departmentIds: isDeptHead ? undefined : f.departmentIds };
  }, [searchParams, isDeptHead]);

  const { data, loading, error, reload } = useInsights(filters);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [saveOpen, setSaveOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (isDeptHead) return;
    departmentsApi.list({ limit: 200 }).then((r) => setDepartments(r.data)).catch(() => {});
  }, [isDeptHead]);

  const setFilters = (next: InsightFilters) => setSearchParams(filtersToSearch(next), { replace: true });

  async function handleExport() {
    if (!data) return;
    setExporting(true);
    try {
      await exportInsightsWorkbook(data, filters.sections, isDeptHead ? 'Department analytics' : 'Platform insights');
    } catch {
      toast({ type: 'error', message: 'Could not build the Excel export.' });
    } finally {
      setExporting(false);
    }
  }

  const title = role === 'analyst' ? 'Platform Insights' : isDeptHead ? 'Department Analytics' : 'Analytics';
  const subtitle = isDeptHead
    ? 'How your department is performing — volume, SLA, backlog and team workload'
    : 'How the whole platform is performing — every department, ticket, booking and payment';

  return (
    <PageWrapper
      title={title}
      subtitle={subtitle}
      actions={
        <div className={styles.actions}>
          <Button variant="ghost" size="sm" leftIcon={<RefreshCw size={14} />} onClick={reload} disabled={loading}>
            Refresh
          </Button>
          <Button variant="outline" size="sm" leftIcon={<Printer size={14} />} onClick={() => window.print()} disabled={!data}>
            Print / PDF
          </Button>
          <Button variant="outline" size="sm" leftIcon={<FileSpreadsheet size={14} />} onClick={handleExport} loading={exporting} disabled={!data}>
            Export Excel
          </Button>
          {canSaveReports && (
            <Button size="sm" leftIcon={<Save size={14} />} onClick={() => setSaveOpen(true)}>
              Save as report
            </Button>
          )}
        </div>
      }
    >
      <InsightFiltersBar value={filters} onChange={setFilters} departments={departments} showDepartments={!isDeptHead} />

      {data && (
        <p className={styles.rangeNote}>
          {new Date(data.range.from).toLocaleDateString(undefined, { dateStyle: 'medium' })} –{' '}
          {new Date(new Date(data.range.to).getTime() - 1).toLocaleDateString(undefined, { dateStyle: 'medium' })}
          {' · compared with the previous period of equal length · updated '}
          {new Date(data.generatedAt).toLocaleTimeString(undefined, { timeStyle: 'short' })}
        </p>
      )}

      {!isQueryable(filters) ? (
        <EmptyState title="Pick a date range" description="Choose both a start and end date to see insights." />
      ) : error ? (
        <EmptyState title="Couldn't load insights" description={error} action={<Button onClick={reload}>Try again</Button>} />
      ) : !data ? (
        <InsightsSkeleton />
      ) : (
        <div className={loading ? styles.stale : undefined} aria-busy={loading}>
          <InsightsView
            data={data}
            sections={filters.sections}
            departmentScoped={isDeptHead}
            onOpenTicket={role === 'analyst' ? undefined : (id) => navigate(`/tickets/${id}`)}
          />
        </div>
      )}

      {canSaveReports && (
        <ReportBuilderModal
          isOpen={saveOpen}
          onClose={() => setSaveOpen(false)}
          initialConfig={filters}
          departments={departments}
          onSaved={(r) => navigate(`/reports/${r.id}`)}
        />
      )}
    </PageWrapper>
  );
}
