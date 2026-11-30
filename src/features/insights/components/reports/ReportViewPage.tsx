import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FileSpreadsheet, Pencil, Printer, Share2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/index';
import { EmptyState } from '@/components/shared/EmptyState';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import { reportsApi } from '@/services/reports';
import type { SavedReport } from '@/services/reports';
import { departmentsApi } from '@/services/departments';
import type { Department } from '@/types/index';
import { DEFAULT_FILTERS } from '../../constants';
import { exportInsightsWorkbook } from '../../exportWorkbook';
import { useInsights } from '../../hooks/useInsights';
import { InsightsView } from '../InsightsView';
import { InsightsSkeleton } from '../InsightsSkeleton';
import { ReportBuilderModal } from './ReportBuilderModal';
import { ShareReportModal } from './ShareReportModal';
import { periodLabel } from '../../reportLabels';
import styles from './Reports.module.css';

export function ReportViewPage(): ReactElement {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const currentUser = useAuthStore((s) => s.currentUser);
  const [report, setReport] = useState<SavedReport | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    try {
      setReport(await reportsApi.get(id));
    } catch {
      setNotFound(true);
    }
  }, [id]);

  useEffect(() => {
    void load();
    departmentsApi.list({ limit: 200 }).then((r) => setDepartments(r.data)).catch(() => {});
  }, [load]);

  const { data, loading, error, reload } = useInsights(report?.config ?? DEFAULT_FILTERS);
  const canEdit = !!report && (report.ownerId === currentUser?.id || currentUser?.role === 'root_admin');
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
      await exportInsightsWorkbook(data, report.config.sections, report.name);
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
        <div className={styles.actions}>
          <Button variant="ghost" size="sm" leftIcon={<ArrowLeft size={14} />} onClick={() => navigate('/reports')}>All reports</Button>
          <Button variant="outline" size="sm" leftIcon={<Printer size={14} />} onClick={() => window.print()} disabled={!data}>Print / PDF</Button>
          <Button variant="outline" size="sm" leftIcon={<FileSpreadsheet size={14} />} onClick={handleExport} loading={exporting} disabled={!data}>Export Excel</Button>
          {canEdit && <Button variant="outline" size="sm" leftIcon={<Pencil size={14} />} onClick={() => setEditOpen(true)}>Edit</Button>}
          {canEdit && <Button size="sm" leftIcon={<Share2 size={14} />} onClick={() => setShareOpen(true)}>Share</Button>}
        </div>
      }
    >
      {report && (
        <div className={styles.viewHeader}>
          <span className={styles.chip}>{periodLabel(report)}</span>
          <span className={styles.chip}>{deptNames || 'All departments'}</span>
          {!!report.config.priorities?.length && <span className={styles.chip}>Priority: {report.config.priorities.join(', ')}</span>}
          {!!report.config.statuses?.length && <span className={styles.chip}>Status: {report.config.statuses.join(', ').replace(/_/g, ' ')}</span>}
          <span>by {report.ownerName ?? 'Unknown'}</span>
        </div>
      )}
      {error ? (
        <EmptyState title="Couldn't load this report" description={error} action={<Button onClick={reload}>Try again</Button>} />
      ) : !report || !data ? (
        <InsightsSkeleton />
      ) : (
        <div style={{ opacity: loading ? 0.55 : 1 }} aria-busy={loading}>
          <InsightsView data={data} sections={report.config.sections} onOpenTicket={currentUser?.role === 'root_admin' ? (t) => navigate(`/tickets/${t}`) : undefined} />
        </div>
      )}

      <ReportBuilderModal isOpen={editOpen} report={report} departments={departments} onClose={() => setEditOpen(false)} onSaved={setReport} />
      <ShareReportModal report={shareOpen ? report : null} onClose={() => setShareOpen(false)} />
    </PageWrapper>
  );
}
