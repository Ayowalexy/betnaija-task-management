import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import { FilePlus2, Search, MoreVertical, Link2 } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button, Dropdown, Input } from '@/components/ui/index';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useToast } from '@/hooks/useToast';
import { useAuthStore } from '@/store/authStore';
import { reportsApi } from '@/services/reports';
import type { SavedReport } from '@/services/reports';
import { departmentsApi } from '@/services/departments';
import type { Department } from '@/types/index';
import { SECTION_META } from '../../constants';
import { periodLabel } from '../../reportLabels';
import { ReportBuilderModal } from './ReportBuilderModal';
import { ShareReportModal } from './ShareReportModal';
import styles from './Reports.module.css';

export function ReportsPage(): ReactElement {
  const navigate = useNavigate();
  const { toast } = useToast();
  const currentUser = useAuthStore((s) => s.currentUser);
  const [reports, setReports] = useState<SavedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [search, setSearch] = useState('');
  const [builder, setBuilder] = useState<{ open: boolean; report: SavedReport | null }>({ open: false, report: null });
  const [shareTarget, setShareTarget] = useState<SavedReport | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavedReport | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setReports(await reportsApi.list());
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to load reports.' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
    departmentsApi.list({ limit: 200 }).then((r) => setDepartments(r.data)).catch(() => {});
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return reports;
    return reports.filter((r) => r.name.toLowerCase().includes(q) || r.description?.toLowerCase().includes(q) || r.ownerName?.toLowerCase().includes(q));
  }, [reports, search]);

  const canEdit = (r: SavedReport) => r.ownerId === currentUser?.id || currentUser?.role === 'root_admin';

  async function handleDuplicate(r: SavedReport) {
    try {
      const copy = await reportsApi.create({ name: `${r.name} (copy)`.slice(0, 200), description: r.description, config: r.config });
      toast({ type: 'success', message: 'Report duplicated.' });
      setReports((prev) => [copy, ...prev]);
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to duplicate.' });
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await reportsApi.remove(deleteTarget.id);
      toast({ type: 'success', message: 'Report deleted. Its share links no longer work.' });
      setReports((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to delete.' });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PageWrapper
      title="Reports"
      subtitle="Saved views of platform performance — open, export, or share with an expiring link"
      actions={<Button leftIcon={<FilePlus2 size={16} />} onClick={() => setBuilder({ open: true, report: null })}>New report</Button>}
    >
      <div className={styles.toolbar}>
        <Input placeholder="Search reports…" leftIcon={<Search size={15} />} value={search} onChange={(e) => setSearch(e.target.value)} wrapperClassName={styles.search} />
      </div>

      {loading ? (
        <EmptyState title="Loading reports…" />
      ) : !filtered.length ? (
        <EmptyState
          title={reports.length ? 'No reports match your search' : 'No reports yet'}
          description={reports.length ? 'Try a different search.' : 'Build a report from any combination of filters and sections, then share it with an expiring link.'}
          action={!reports.length ? <Button onClick={() => setBuilder({ open: true, report: null })}>Build your first report</Button> : undefined}
        />
      ) : (
        <div className={styles.library}>
          {filtered.map((r) => (
            <div
              key={r.id}
              className={styles.reportCard}
              role="button"
              tabIndex={0}
              onClick={() => navigate(`/reports/${r.id}`)}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/reports/${r.id}`)}
            >
              <div className={styles.reportCardTop}>
                <h3 className={styles.reportName}>{r.name}</h3>
                <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} role="presentation">
                  <Dropdown
                    align="right"
                    trigger={<Button variant="ghost" size="sm" aria-label={`Actions for ${r.name}`}><MoreVertical size={15} /></Button>}
                    items={[
                      { label: 'Open', onClick: () => navigate(`/reports/${r.id}`) },
                      ...(canEdit(r) ? [
                        { label: 'Edit', onClick: () => setBuilder({ open: true, report: r }) },
                        { label: 'Share…', onClick: () => setShareTarget(r) },
                      ] : []),
                      { label: 'Duplicate', onClick: () => void handleDuplicate(r), dividerAfter: canEdit(r) },
                      ...(canEdit(r) ? [{ label: 'Delete', variant: 'danger' as const, onClick: () => setDeleteTarget(r) }] : []),
                    ]}
                  />
                </div>
              </div>
              {r.description && <p className={styles.reportDesc}>{r.description}</p>}
              <div className={styles.chips}>
                <span className={styles.chip}>{periodLabel(r)}</span>
                <span className={styles.chip}>{r.config.sections.length} section{r.config.sections.length === 1 ? '' : 's'}</span>
                {!!r.config.departmentIds?.length && <span className={styles.chip}>{r.config.departmentIds.length} dept{r.config.departmentIds.length === 1 ? '' : 's'}</span>}
                {r.activeShareCount > 0 && (
                  <span className={styles.chip}><Link2 size={10} aria-hidden="true" /> {r.activeShareCount} active link{r.activeShareCount === 1 ? '' : 's'}</span>
                )}
              </div>
              <div className={styles.reportMeta} title={r.config.sections.map((s) => SECTION_META[s]?.label).join(', ')}>
                <span>{r.ownerName ?? 'Unknown'}</span>
                <span>Updated {formatDistanceToNow(new Date(r.updatedAt), { addSuffix: true })}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <ReportBuilderModal
        isOpen={builder.open}
        report={builder.report}
        departments={departments}
        onClose={() => setBuilder({ open: false, report: null })}
        onSaved={(saved) => {
          if (builder.report) setReports((prev) => prev.map((r) => (r.id === saved.id ? saved : r)));
          else navigate(`/reports/${saved.id}`);
        }}
      />
      <ShareReportModal report={shareTarget} onClose={() => setShareTarget(null)} onChanged={load} />
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        danger
        title="Delete report?"
        description={`“${deleteTarget?.name}” will be deleted and every share link to it will stop working. This can't be undone.`}
        confirmLabel="Delete report"
      />
    </PageWrapper>
  );
}
