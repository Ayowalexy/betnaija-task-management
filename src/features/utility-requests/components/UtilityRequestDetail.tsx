import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, CheckCircle2, XCircle, Ban, Pencil, PackageCheck } from 'lucide-react';
import { Button } from '@/components/ui/index.js';
import { Badge } from '@/components/ui/index.js';
import { EmptyState } from '@/components/shared/EmptyState.js';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog.js';
import { DataTable } from '@/components/shared/DataTable.js';
import type { Column } from '@/components/shared/DataTable.js';
import { useAuthStore } from '@/store/authStore.js';
import { useModal } from '@/hooks/useModal.js';
import { useToast } from '@/hooks/useToast.js';
import { utilityRequestsApi } from '@/api/utility-requests.js';
import { useUtilityRequestActions } from '../hooks/useUtilityRequestActions.js';
import { STATUS_LABELS, getUtilityRequestStatusVariant } from '../types.js';
import { UtilityRequestCommentThread } from './UtilityRequestCommentThread.js';
import { RejectRequestModal } from './RejectRequestModal.js';
import { EditUtilityRequestModal } from './EditUtilityRequestModal.js';
import type { UtilityRequest, UtilityRequestLogEntry } from '@/types/index.js';
import styles from './UtilityRequestDetail.module.css';

interface UtilityRequestDetailProps {
  request: UtilityRequest;
  onRefresh: () => void;
}

const LOG_ACTION_LABELS: Record<UtilityRequestLogEntry['action'], string> = {
  created: 'Created',
  updated: 'Updated',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

export function UtilityRequestDetail({ request, onRefresh }: UtilityRequestDetailProps) {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const { approveRequest, rejectRequest, cancelRequest, completeRequest } = useUtilityRequestActions(onRefresh);
  const { toast } = useToast();
  const rejectModal = useModal();
  const editModal = useModal();
  const [confirm, setConfirm] = useState<{ kind: 'approve' | 'complete' | 'cancel'; busy: boolean } | null>(null);

  const role = currentUser?.role;
  const isRequestor = currentUser?.id === request.requestorId;
  const isDeptHead = role === 'dept_head' && currentUser?.departmentId === request.departmentId;
  const isAdmin = role === 'root_admin';
  const isApprover = isDeptHead || isAdmin;

  const canApprove = isApprover && request.status === 'pending';
  const canReject = isApprover && request.status === 'pending';
  const canComplete = isApprover && request.status === 'approved';
  const canCancel = isRequestor && (request.status === 'pending' || request.status === 'approved');
  const canEdit = isRequestor && (request.status === 'pending' || request.status === 'approved');

  const CONFIRM_COPY = {
    approve: {
      title: 'Approve this request?',
      description: `${request.requestorName ?? 'The requestor'} will be notified and the booking is confirmed for the selected time.`,
      confirm: 'Approve',
      danger: false,
    },
    complete: {
      title: 'Mark as completed?',
      description: 'This closes the booking — the utility is treated as returned / no longer in use.',
      confirm: 'Mark completed',
      danger: false,
    },
    cancel: {
      title: 'Cancel this request?',
      description: 'Your booking will be withdrawn and the approver notified. You will need to submit a new request to book it again.',
      confirm: 'Cancel request',
      danger: true,
    },
  } as const;

  async function runConfirmed(): Promise<void> {
    if (!confirm) return;
    setConfirm({ ...confirm, busy: true });
    if (confirm.kind === 'approve') await approveRequest(request.id);
    if (confirm.kind === 'complete') await completeRequest(request.id);
    if (confirm.kind === 'cancel') await cancelRequest(request.id);
    setConfirm(null);
  }

  async function handleReject(reason: string): Promise<void> {
    await rejectRequest(request.id, reason);
  }

  async function handleSaveEdit(data: { utilityOptionId: string; date: string; startTime: string; endTime: string; details: string }): Promise<void> {
    try {
      await utilityRequestsApi.update(request.id, data);
      toast({ type: 'success', message: 'Request updated.' });
      onRefresh();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update request.' });
    }
  }

  const logColumns: Column<UtilityRequestLogEntry>[] = [
    {
      key: 'timestamp',
      header: 'Time',
      width: '170px',
      sortable: true,
      render: (entry) => (
        <span className={styles.logTime}>{format(new Date(entry.timestamp), 'MMM d, yyyy · HH:mm')}</span>
      ),
    },
    {
      key: 'actor',
      header: 'By',
      width: '160px',
      render: (entry) => (
        <span className={styles.logActor}>{entry.actorName ?? entry.actorId}</span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      width: '130px',
      render: (entry) => <span className={styles.logAction}>{LOG_ACTION_LABELS[entry.action]}</span>,
    },
    {
      key: 'note',
      header: 'Note',
      render: (entry) => <span className={styles.logNote}>{entry.note ?? '—'}</span>,
    },
  ];

  const log = request.log ?? [];

  return (
    <div className={styles.page}>
      {/* Breadcrumb */}
      <div className={styles.breadcrumb}>
        <button type="button" className={styles.backBtn} onClick={() => navigate('/utility-requests')}>
          <ArrowLeft size={14} aria-hidden="true" />
          Utility Requests
        </button>
        <span className={styles.breadSep}>/</span>
        <span className={styles.breadCurrent}>#{request.id.toUpperCase()}</span>
      </div>

      <div className={styles.layout}>
        {/* Left Panel */}
        <div className={styles.leftPanel}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{request.utilityName ?? request.utilityId}</h1>
            {canEdit && (
              <button type="button" className={styles.editBtn} onClick={editModal.open} aria-label="Edit request">
                <Pencil size={14} />
              </button>
            )}
          </div>

          <div className={styles.badgeRow}>
            <Badge variant={getUtilityRequestStatusVariant(request.status)} dot>
              {STATUS_LABELS[request.status]}
            </Badge>
            {request.utilityOptionName && <span className={styles.optionBadge}>{request.utilityOptionName}</span>}
            {request.departmentName && <span className={styles.deptBadge}>{request.departmentName}</span>}
          </div>

          {request.status === 'rejected' && request.rejectionReason && (
            <div className={styles.rejectionNotice}>
              <strong>Rejection reason:</strong> {request.rejectionReason}
            </div>
          )}

          <div className={styles.description}>
            {(request.details ?? '').split('\n').map((para, i) => (
              <p key={i} className={styles.descPara}>{para}</p>
            ))}
          </div>

          {/* Meta grid */}
          <div className={styles.metaGrid}>
            <span className={styles.metaLabel}>Requestor</span>
            <span className={styles.metaValue}>{request.requestorName ?? '—'}</span>
            <span className={styles.metaLabel}>Date</span>
            <span className={styles.metaValue}>{format(new Date(request.date), 'EEEE, MMM d, yyyy')}</span>
            <span className={styles.metaLabel}>Time</span>
            <span className={styles.metaValue}>{request.startTime} – {request.endTime}</span>
            <span className={styles.metaLabel}>Requested</span>
            <span className={styles.metaValue}>{format(new Date(request.createdAt), 'MMM d, yyyy · HH:mm')}</span>
          </div>

          {/* Action bar */}
          <div className={styles.actionBar}>
            {canApprove && (
              <Button leftIcon={<CheckCircle2 size={14} />} onClick={() => setConfirm({ kind: 'approve', busy: false })}>
                Approve
              </Button>
            )}
            {canReject && (
              <Button variant="secondary" leftIcon={<XCircle size={14} />} onClick={rejectModal.open}>
                Reject
              </Button>
            )}
            {canComplete && (
              <Button variant="secondary" leftIcon={<PackageCheck size={14} />} onClick={() => setConfirm({ kind: 'complete', busy: false })}>
                Mark Completed
              </Button>
            )}
            {canCancel && (
              <Button variant="ghost" leftIcon={<Ban size={14} />} onClick={() => setConfirm({ kind: 'cancel', busy: false })}>
                Cancel Request
              </Button>
            )}
          </div>
        </div>

        {/* Right Panel */}
        <div className={styles.rightPanel}>
          <UtilityRequestCommentThread requestId={request.id} />
        </div>
      </div>

      {/* Activity Log */}
      <div className={styles.logSection}>
        <h3 className={styles.logTitle}>Activity Log</h3>
        <DataTable
          columns={logColumns}
          data={[...log].sort(
            (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          )}
          keyExtractor={(entry) => entry.id}
          pageSize={10}
          emptyState={<EmptyState title="No activity yet" description="Updates to this request will show up here." />}
        />
      </div>

      <RejectRequestModal isOpen={rejectModal.isOpen} onClose={rejectModal.close} onReject={handleReject} />
      {confirm && (
        <ConfirmDialog
          isOpen
          onClose={() => !confirm.busy && setConfirm(null)}
          onConfirm={() => void runConfirmed()}
          loading={confirm.busy}
          title={CONFIRM_COPY[confirm.kind].title}
          description={CONFIRM_COPY[confirm.kind].description}
          confirmLabel={CONFIRM_COPY[confirm.kind].confirm}
          cancelLabel={confirm.kind === 'cancel' ? 'Keep request' : 'Cancel'}
          danger={CONFIRM_COPY[confirm.kind].danger}
        />
      )}
      <EditUtilityRequestModal
        isOpen={editModal.isOpen}
        onClose={editModal.close}
        request={request}
        onSave={handleSaveEdit}
      />
    </div>
  );
}
