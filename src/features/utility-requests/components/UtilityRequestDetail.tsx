import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, CheckCircle2, XCircle, Ban, Pencil, PackageCheck } from 'lucide-react';
import { Button } from '../../../components/ui/index.js';
import { Avatar } from '../../../components/ui/index.js';
import { Badge } from '../../../components/ui/index.js';
import { EmptyState } from '../../../components/shared/EmptyState.js';
import { ConfirmDialog } from '../../../components/shared/ConfirmDialog.js';
import { DataTable } from '../../../components/shared/DataTable.js';
import type { Column } from '../../../components/shared/DataTable.js';
import { useUtilityRequestStore } from '../../../store/utilityRequestStore.js';
import { useAuthStore } from '../../../store/authStore.js';
import { useModal } from '../../../hooks/useModal.js';
import { useToast } from '../../../hooks/useToast.js';
import { getDeptById } from '../../../mocks/departments.js';
import { getUserById } from '../../../mocks/users.js';
import { getUtilityById } from '../../../mocks/utilities.js';
import { useUtilityRequestActions } from '../hooks/useUtilityRequestActions.js';
import { STATUS_LABELS, getUtilityRequestStatusVariant } from '../types.js';
import { UtilityRequestCommentThread } from './UtilityRequestCommentThread.js';
import { RejectRequestModal } from './RejectRequestModal.js';
import { EditUtilityRequestModal } from './EditUtilityRequestModal.js';
import type { UtilityRequestLogEntry } from '../../../types/index.js';

interface UtilityRequestDetailProps {
  requestId: string;
}

const LOG_ACTION_LABELS: Record<UtilityRequestLogEntry['action'], string> = {
  created: 'Created',
  updated: 'Updated',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
  completed: 'Completed',
};

export function UtilityRequestDetail({ requestId }: UtilityRequestDetailProps) {
  const navigate = useNavigate();
  const requests = useUtilityRequestStore((s) => s.requests);
  const updateRequest = useUtilityRequestStore((s) => s.updateRequest);
  const addLogEntry = useUtilityRequestStore((s) => s.addLogEntry);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { approveRequest, rejectRequest, cancelRequest, completeRequest } = useUtilityRequestActions();
  const { toast } = useToast();
  const rejectModal = useModal();
  const editModal = useModal();
  const [confirm, setConfirm] = useState<'approve' | 'complete' | 'cancel' | null>(null);

  const request = requests.find((r) => r.id === requestId);

  if (!request) {
    return (
      <div className="flex flex-col items-center gap-4 p-16">
        <EmptyState title="Request not found" description="This utility request doesn't exist or has been deleted." />
        <Button variant="ghost" leftIcon={<ArrowLeft size={14} />} onClick={() => navigate('/utility-requests')}>
          Back to Utility Requests
        </Button>
      </div>
    );
  }

  const utility = getUtilityById(request.utilityId);
  const option = utility?.options.find((o) => o.id === request.utilityOptionId);
  const dept = getDeptById(request.departmentId);
  const requestor = getUserById(request.requestorId);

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
      description: `${requestor?.name ?? 'The requestor'} will be notified and the booking is confirmed for the selected time.`,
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

  function runConfirmed(): void {
    if (confirm === 'approve') approveRequest(request!.id);
    if (confirm === 'complete') completeRequest(request!.id);
    if (confirm === 'cancel') cancelRequest(request!.id);
    setConfirm(null);
  }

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
        <span className="text-xs text-text-tertiary whitespace-nowrap">{format(new Date(entry.timestamp), 'MMM d, yyyy · HH:mm')}</span>
      ),
    },
    {
      key: 'actor',
      header: 'By',
      width: '160px',
      render: (entry) => {
        const actor = getUserById(entry.actorId);
        return <span className="text-sm text-text-secondary">{actor?.name ?? entry.actorId}</span>;
      },
    },
    {
      key: 'action',
      header: 'Action',
      width: '130px',
      render: (entry) => <span className="text-sm font-medium text-text-primary">{LOG_ACTION_LABELS[entry.action]}</span>,
    },
    {
      key: 'note',
      header: 'Note',
      render: (entry) => <span className="text-sm text-text-secondary">{entry.note ?? '—'}</span>,
    },
  ];

  const log = request.log ?? [];

  return (
    <div className="flex flex-col gap-5 p-6 max-w-350 my-0 mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <button type="button" className="inline-flex items-center gap-1 text-sm text-text-secondary bg-transparent border-0 cursor-pointer p-0 transition-colors duration-100 ease-ui hover:text-primary" onClick={() => navigate('/utility-requests')}>
          <ArrowLeft size={14} aria-hidden="true" />
          Utility Requests
        </button>
        <span className="text-text-disabled text-sm">/</span>
        <span className="text-sm font-medium text-text-primary font-mono">#{request.id.toUpperCase()}</span>
      </div>

      <div className="grid grid-cols-[1fr_420px] gap-6 items-start [@media(max-width:1100px)]:grid-cols-[1fr]">
        {/* Left Panel */}
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-text-primary m-0 leading-tight flex-1">{utility?.name ?? request.utilityId}</h1>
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
            {option && <span className="text-xs font-medium text-text-secondary bg-bg-subtle border border-border-default rounded-full py-[3px] px-3">{option.name}</span>}
            {dept && <span className="text-xs font-medium text-text-secondary bg-bg-subtle border border-border-default rounded-full py-[3px] px-3">{dept.name}</span>}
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
              {requestor ? (
                <span className="flex items-center gap-2">
                  <Avatar initials={requestor.avatarInitials} color={requestor.avatarColor} size="xs" name={requestor.name} />
                  <span>
                    <span className="block font-medium text-text-primary text-sm">{requestor.name}</span>
                    <span className="block text-xs text-text-tertiary">{requestor.email}</span>
                  </span>
                </span>
              ) : '—'}
            </span>
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Date</span>
            <span className="text-sm text-text-secondary flex items-center">{format(new Date(request.date), 'EEEE, MMM d, yyyy')}</span>
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Time</span>
            <span className="text-sm text-text-secondary flex items-center">{request.startTime} – {request.endTime}</span>
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Requested</span>
            <span className="text-sm text-text-secondary flex items-center">{format(new Date(request.createdAt), 'MMM d, yyyy · HH:mm')}</span>
          </div>

          {/* Action bar */}
          <div className="flex flex-wrap gap-3 border-t border-t-border-default pt-4">
            {canApprove && (
              <Button leftIcon={<CheckCircle2 size={14} />} onClick={() => setConfirm('approve')}>
                Approve
              </Button>
            )}
            {canReject && (
              <Button variant="secondary" leftIcon={<XCircle size={14} />} onClick={rejectModal.open}>
                Reject
              </Button>
            )}
            {canComplete && (
              <Button variant="secondary" leftIcon={<PackageCheck size={14} />} onClick={() => setConfirm('complete')}>
                Mark Completed
              </Button>
            )}
            {canCancel && (
              <Button variant="ghost" leftIcon={<Ban size={14} />} onClick={() => setConfirm('cancel')}>
                Cancel Request
              </Button>
            )}
          </div>
        </div>

        {/* Right Panel */}
        <div className="bg-bg-elevated border border-border-default rounded-lg p-5 h-[calc(100vh_-_220px)] min-h-125 sticky top-6 overflow-hidden flex flex-col">
          <UtilityRequestCommentThread requestId={request.id} />
        </div>
      </div>

      {/* Activity Log */}
      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold text-text-primary m-0">Activity Log</h3>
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
          onClose={() => setConfirm(null)}
          onConfirm={runConfirmed}
          title={CONFIRM_COPY[confirm].title}
          description={CONFIRM_COPY[confirm].description}
          confirmLabel={CONFIRM_COPY[confirm].confirm}
          cancelLabel={confirm === 'cancel' ? 'Keep request' : 'Cancel'}
          danger={CONFIRM_COPY[confirm].danger}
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
