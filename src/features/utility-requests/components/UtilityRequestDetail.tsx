import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { ArrowLeft, CheckCircle2, XCircle, Ban, Pencil, PackageCheck } from 'lucide-react';
import { Button } from '@/components/ui/index.js';
import { Avatar } from '@/components/ui/index.js';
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
import { STATUS_LABELS, getUtilityRequestStatusVariant, hhmm } from '../types.js';
import type { EditUtilityRequestFormData } from '../schemas.js';
import { UtilityRequestCommentThread } from './UtilityRequestCommentThread.js';
import { RejectRequestModal } from './RejectRequestModal.js';
import { EditUtilityRequestModal } from './EditUtilityRequestModal.js';
import type { UtilityRequest, UtilityRequestLogEntry } from '@/types/index.js';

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
  commented: 'Commented',
  comment_edited: 'Edited a comment',
  comment_deleted: 'Deleted a comment',
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function UtilityRequestDetail({ request, onRefresh }: UtilityRequestDetailProps) {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const { approveRequest, rejectRequest, cancelRequest, completeRequest } = useUtilityRequestActions(onRefresh);
  const { toast } = useToast();
  const rejectModal = useModal();
  const editModal = useModal();
  const [confirm, setConfirm] = useState<{ kind: 'approve' | 'complete' | 'cancel'; busy: boolean } | null>(null);

  // Mirrors utility-requests.service.ts: approve/reject/complete need root admin or the head of the
  // request's department; edit/cancel are the requestor's alone, while pending or approved.
  const role = currentUser?.role;
  const isRequestor = currentUser?.id === request.requestorId;
  const isDeptHead = role === 'dept_head' && currentUser?.departmentId === request.departmentId;
  const isAdmin = role === 'root_admin';
  const isApprover = isDeptHead || isAdmin;
  const isOpen = request.status === 'pending' || request.status === 'approved';

  const canApprove = isApprover && request.status === 'pending';
  const canReject = isApprover && request.status === 'pending';
  const canComplete = isApprover && request.status === 'approved';
  const canCancel = isRequestor && isOpen;
  const canEdit = isRequestor && isOpen;

  const requestorName = request.requestorName ?? 'Unknown user';
  const startTime = hhmm(request.startTime);
  const endTime = hhmm(request.endTime);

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

  async function handleSaveEdit(data: EditUtilityRequestFormData): Promise<boolean> {
    try {
      await utilityRequestsApi.update(request.id, data);
      toast({ type: 'success', message: 'Request updated.' });
      onRefresh();
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update request.' });
      return false;
    }
  }

  const logColumns: Column<UtilityRequestLogEntry>[] = [
    {
      key: 'timestamp',
      header: 'Time',
      width: '170px',
      render: (entry) => (
        <span className="text-xs text-text-tertiary whitespace-nowrap">{format(new Date(entry.timestamp), 'MMM d, yyyy · HH:mm')}</span>
      ),
    },
    {
      key: 'actor',
      header: 'By',
      width: '160px',
      render: (entry) => <span className="text-sm text-text-secondary">{entry.actorName ?? entry.actorId}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      width: '150px',
      render: (entry) => <span className="text-sm font-medium text-text-primary">{LOG_ACTION_LABELS[entry.action] ?? entry.action}</span>,
    },
    {
      key: 'note',
      header: 'Note',
      render: (entry) => <span className="text-sm text-text-secondary">{entry.note ?? '—'}</span>,
    },
  ];

  const log = [...(request.log ?? [])].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );

  return (
    <div className="flex flex-col gap-5 p-6 max-w-350 my-0 mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <button type="button" className="inline-flex items-center gap-1 text-sm text-text-secondary bg-transparent border-0 cursor-pointer p-0 transition-colors duration-100 ease-ui hover:text-primary" onClick={() => navigate('/utility-requests')}>
          <ArrowLeft size={14} aria-hidden="true" />
          Utility Requests
        </button>
        <span className="text-text-disabled text-sm">/</span>
        <span className="text-sm font-medium text-text-primary font-mono" title={request.id}>#{request.id.slice(0, 8).toUpperCase()}</span>
      </div>

      <div className="grid grid-cols-[1fr_420px] gap-6 items-start [@media(max-width:1100px)]:grid-cols-[1fr]">
        {/* Left Panel */}
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-text-primary m-0 leading-tight flex-1">{request.utilityName ?? request.utilityId}</h1>
            {canEdit && (
              <button type="button" className="shrink-0 inline-flex items-center justify-center w-7 h-7 border border-border-default rounded-sm bg-transparent text-text-tertiary cursor-pointer transition-all duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={editModal.open} aria-label="Edit request">
                <Pencil size={14} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Badge variant={getUtilityRequestStatusVariant(request.status)} dot>
              {STATUS_LABELS[request.status]}
            </Badge>
            {request.utilityOptionName && <span className="text-xs font-medium text-text-secondary bg-bg-subtle border border-border-default rounded-full py-[3px] px-3">{request.utilityOptionName}</span>}
            {request.departmentName && <span className="text-xs font-medium text-text-secondary bg-bg-subtle border border-border-default rounded-full py-[3px] px-3">{request.departmentName}</span>}
          </div>

          {request.status === 'rejected' && request.rejectionReason && (
            <div className="text-sm text-error-text bg-error-bg border border-error-border rounded-md py-3 px-4 leading-relaxed">
              <strong>Rejection reason:</strong> {request.rejectionReason}
            </div>
          )}

          <div className="bg-bg-subtle rounded-md p-4">
            {(request.details ?? '').split('\n').map((para, i) => (
              <p key={i} className="text-sm text-text-secondary leading-relaxed last:mb-0 mb-2">{para}</p>
            ))}
          </div>

          {/* Meta grid */}
          <div className="grid grid-cols-[100px_1fr] gap-y-3 gap-x-4 bg-bg-elevated border border-border-default rounded-lg p-4">
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Requestor</span>
            <span className="text-sm text-text-secondary flex items-center">
              {request.requestorName ? (
                <span className="flex items-center gap-2">
                  <Avatar initials={initialsOf(requestorName)} color="#4F6EF7" size="xs" name={requestorName} />
                  <span className="font-medium text-text-primary text-sm">{requestorName}</span>
                </span>
              ) : '—'}
            </span>
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Date</span>
            <span className="text-sm text-text-secondary flex items-center">{format(parseISO(request.date), 'EEEE, MMM d, yyyy')}</span>
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Time</span>
            <span className="text-sm text-text-secondary flex items-center">{startTime} – {endTime}</span>
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Requested</span>
            <span className="text-sm text-text-secondary flex items-center">{format(new Date(request.createdAt), 'MMM d, yyyy · HH:mm')}</span>
          </div>

          {/* Action bar — only what the backend will allow this user */}
          {(canApprove || canReject || canComplete || canCancel) && (
            <div className="flex flex-wrap gap-3 border-t border-t-border-default pt-4">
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
          )}
        </div>

        {/* Right Panel */}
        <div className="bg-bg-elevated border border-border-default rounded-lg p-5 h-[calc(100vh_-_220px)] min-h-125 sticky top-6 overflow-hidden flex flex-col">
          <UtilityRequestCommentThread requestId={request.id} onActivity={onRefresh} />
        </div>
      </div>

      {/* Activity Log */}
      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold text-text-primary m-0">Activity Log</h3>
        <DataTable
          columns={logColumns}
          data={log}
          keyExtractor={(entry) => entry.id}
          pageSize={10}
          emptyState={<EmptyState title="No activity yet" description="Updates to this request will show up here." />}
        />
      </div>

      <RejectRequestModal isOpen={rejectModal.isOpen} onClose={rejectModal.close} onReject={(reason) => rejectRequest(request.id, reason)} />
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
