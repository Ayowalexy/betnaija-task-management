import { useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileSpreadsheet, Pencil, Printer, Share2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/index';
import { EmptyState } from '@/components/shared/EmptyState';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import { useReport } from '@/queries/reports';
import { useDepartments } from '@/queries/departments';
import { useInsights } from '@/queries/insights';
import { DEFAULT_FILTERS } from '../../constants';
import { insightsApi } from '@/api/insights';
import { exportInsightsWorkbook } from '../../exportWorkbook';
import { isQueryable } from '../../filterParams';
import { InsightsView } from '../InsightsView';
import { InsightsSkeleton } from '../InsightsSkeleton';
import { ReportBuilderModal } from './ReportBuilderModal';
import { ShareReportModal } from './ShareReportModal';
import { periodLabel } from '../../reportLabels';

export function ReportViewPage(): ReactElement {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const currentUser = useAuthStore((s) => s.currentUser);
  const reportQuery = useReport(id || undefined);
  const report = reportQuery.data ?? null;
  const notFound = reportQuery.isError && !report;
  const departments = useDepartments({ limit: 200 }).data?.data ?? [];
  const [editOpen, setEditOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const config = report?.config ?? DEFAULT_FILTERS;
  const insightsQuery = useInsights(config, { enabled: !!report && isQueryable(config) });
  const data = insightsQuery.data ?? null;
  const loading = insightsQuery.isFetching;
  const error = insightsQuery.isError ? insightsQuery.error.message : null;
  const reload = () => void insightsQuery.refetch();
  const canEdit = !!report && report.ownerId === currentUser?.id;
  const deptNames = (report?.config.departmentIds ?? [])
    .map((d) => departments.find((x) => x.id === d)?.name)
    .filter(Boolean)
    .join(', ');

  if (notFound) {
    return (
      <PageWrapper title="Report not found">
        <EmptyState title="This report doesn't exist" description="It may have been deleted." action={<Button onClick={() => navigate('/reports')}>Back to reports</Button>} />
      </PageWrapper>
    );
  }

  async function handleExport() {
    if (!data || !report) return;
    setExporting(true);
    try {
      const tickets = await insightsApi.tickets(report.config);
      await exportInsightsWorkbook(data, report.config.sections, report.name, tickets);
    } catch {
      toast({ type: 'error', message: 'Could not build the Excel export.' });
    } finally {
      setExporting(false);
    }
  }

  return (
    <PageWrapper
      title={report?.name ?? 'Report'}
      subtitle={report?.description ?? undefined}
      actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft size={14} />} onClick={() => navigate('/reports')}>All reports</Button>
          <Button variant="outline" size="sm" leftIcon={<Printer size={14} />} onClick={() => window.print()} disabled={!data}>Print / PDF</Button>
          <Button variant="outline" size="sm" leftIcon={<FileSpreadsheet size={14} />} onClick={handleExport} loading={exporting} disabled={!data}>Export Excel</Button>
          {canEdit && <Button variant="outline" size="sm" leftIcon={<Pencil size={14} />} onClick={() => setEditOpen(true)}>Edit</Button>}
          {canEdit && <Button size="sm" leftIcon={<Share2 size={14} />} onClick={() => setShareOpen(true)}>Share</Button>}
        </div>
      }
    >
      {report && (
        <div className="flex flex-wrap gap-2 items-center text-xs text-text-secondary mb-4">
          <span className="text-xs py-0.5 px-2 rounded-full bg-bg-muted text-text-secondary">{periodLabel(report)}</span>
          <span className="text-xs py-0.5 px-2 rounded-full bg-bg-muted text-text-secondary">{deptNames || 'All departments'}</span>
          {!!report.config.priorities?.length && <span className="text-xs py-0.5 px-2 rounded-full bg-bg-muted text-text-secondary">Priority: {report.config.priorities.join(', ')}</span>}
          {!!report.config.statuses?.length && <span className="text-xs py-0.5 px-2 rounded-full bg-bg-muted text-text-secondary">Status: {report.config.statuses.join(', ').replace(/_/g, ' ')}</span>}
          <span>by {report.ownerName ?? 'Unknown'}</span>
        </div>
      )}
      {error ? (
        <EmptyState title="Couldn't load this report" description={error} action={<Button onClick={reload}>Try again</Button>} />
      ) : !report || !data ? (
        <InsightsSkeleton />
      ) : (
        <div className={loading ? 'opacity-55' : undefined} aria-busy={loading}>
          <InsightsView data={data} sections={report.config.sections} />
        </div>
      )}

      <ReportBuilderModal isOpen={editOpen} report={report} departments={departments} onClose={() => setEditOpen(false)} />
      <ShareReportModal report={shareOpen ? report : null} onClose={() => setShareOpen(false)} />
    </PageWrapper>
  );
}
