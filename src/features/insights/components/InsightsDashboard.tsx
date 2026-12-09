import { useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileSpreadsheet, Printer, Save, RefreshCw } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/index';
import { EmptyState } from '@/components/shared/EmptyState';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import type { InsightFilters } from '@/api/insights';
import { useDepartments } from '@/queries/departments';
import { useInsights } from '@/queries/insights';
import { insightsViewFor } from '../views';
import { filtersFromSearch, filtersToSearch, isQueryable } from '../filterParams';
import { insightsApi } from '@/api/insights';
import { exportInsightsWorkbook } from '../exportWorkbook';
import { InsightFiltersBar } from './InsightFiltersBar';
import { InsightsView } from './InsightsView';
import { InsightsSkeleton } from './InsightsSkeleton';
import { ReportBuilderModal } from './reports/ReportBuilderModal';

/**
 * The analytics page for every role that has one. What each role sees is defined in
 * ../views.ts — the analyst gets the full workspace, the root admin an operational overview,
 * and the dept head a lean view of their own department (scoped by the data layer too).
 */
export function InsightsDashboard(): ReactElement {
  const navigate = useNavigate();
  const { toast } = useToast();
  const role = useAuthStore((s) => s.currentUser?.role);
  const view = insightsViewFor(role);
  const isDeptHead = view.departmentScoped;
  const canSaveReports = view.canSaveReports;

  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => {
    const f = filtersFromSearch(searchParams);
    // Only the filters this view offers may apply — a hidden filter must never skew the numbers.
    return {
      ...f,
      sections: view.sections,
      departmentIds: view.filters.departments ? f.departmentIds : undefined,
      priorities: view.filters.priority ? f.priorities : undefined,
      statuses: view.filters.status ? f.statuses : undefined,
      granularity: view.filters.interval ? f.granularity : 'auto',
    } satisfies InsightFilters;
  }, [searchParams, view]);

  // A new filter set cancels the request for the one it replaces; the last result stays on
  // screen (dimmed) until the new one arrives.
  const insightsQuery = useInsights(filters, { enabled: isQueryable(filters) });
  const data = insightsQuery.data ?? null;
  const loading = insightsQuery.isFetching;
  const error = insightsQuery.isError ? insightsQuery.error.message : null;
  const reload = () => void insightsQuery.refetch();
  const departments = useDepartments({ limit: 200 }, { enabled: !isDeptHead }).data?.data ?? [];
  const [saveOpen, setSaveOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const setFilters = (next: InsightFilters) => setSearchParams(filtersToSearch(next), { replace: true });

  async function handleExport() {
    if (!data) return;
    setExporting(true);
    try {
      const tickets = await insightsApi.tickets(filters);
      await exportInsightsWorkbook(data, filters.sections, view.title, tickets);
    } catch {
      toast({ type: 'error', message: 'Could not build the Excel export.' });
    } finally {
      setExporting(false);
    }
  }

  const { title, subtitle } = view;

  return (
    <PageWrapper
      title={title}
      subtitle={subtitle}
      actions={
        <div className="flex flex-wrap gap-2 print:hidden">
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
      <InsightFiltersBar
        value={filters}
        onChange={setFilters}
        departments={departments}
        showDepartments={view.filters.departments}
        showPriority={view.filters.priority}
        showStatus={view.filters.status}
        showInterval={view.filters.interval}
      />

      {data && (
        <p className="text-xs text-text-secondary mb-4">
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
        <div className={loading ? 'opacity-55 transition-opacity duration-150 ease-ui pointer-events-none' : undefined} aria-busy={loading}>
          <InsightsView
            data={data}
            sections={filters.sections}
            departmentScoped={isDeptHead}
            kpiKeys={view.kpis}
            trendVariant={view.trend}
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
