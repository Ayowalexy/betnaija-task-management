import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, ArrowRightLeft, TrendingUp, CheckCircle2, XCircle, CreditCard, Pencil, Check, X } from 'lucide-react';
import type { TicketStatus } from '../../../types/index';
import { Button } from '../../../components/ui/index';
import { Avatar } from '../../../components/ui/index';
import { SLACountdown } from '../../../components/shared/SLACountdown';
import { EmptyState } from '../../../components/shared/EmptyState';
import { useTicketStore } from '../../../store/ticketStore';
import { useAuthStore } from '../../../store/authStore';
import { useModal } from '../../../hooks/useModal';
import { getDeptById } from '../../../mocks/departments';
import { getUserById } from '../../../mocks/users';
import { useTicketActions } from '../hooks/useTicketActions';
import { TicketStatusBadge } from './TicketStatusBadge';
import { TicketPriorityBadge } from './TicketPriorityBadge';
import { CommentThread } from './CommentThread';
import { TransferModal } from './TransferModal';
import { PaymentModal } from './PaymentModal';
import { LinkedTickets } from './LinkedTickets';
import { TICKET_ACTION_COPY } from './ticketActionCopy';
import type { TicketAction } from './ticketActionCopy';
import { ConfirmDialog } from '../../../components/shared/ConfirmDialog';
import { recordAudit } from '../../../store/auditStore';

interface TicketDetailProps {
  ticketId: string;
}

export function TicketDetail({ ticketId }: TicketDetailProps) {
  const navigate = useNavigate();
  const tickets = useTicketStore((s) => s.tickets);
  const updateTicket = useTicketStore((s) => s.updateTicket);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { acceptTicket, resolveTicket, closeTicket, escalateTicket } = useTicketActions();
  const transferModal = useModal();
  const paymentModal = useModal();
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [pending, setPending] = useState<{ action: TicketAction; note: string } | null>(null);
  const [statusChange, setStatusChange] = useState<TicketStatus | null>(null);

  const ticket = tickets.find((t) => t.id === ticketId);

  if (!ticket) {
    return (
      <div className="flex flex-col items-center gap-4 p-16">
        <EmptyState title="Ticket not found" description="This ticket doesn't exist or has been deleted." />
        <Button variant="ghost" leftIcon={<ArrowLeft size={14} />} onClick={() => navigate('/tickets')}>
          Back to Tickets
        </Button>
      </div>
    );
  }

  const role = currentUser?.role;
  const isAssignee = currentUser?.id === ticket.assigneeId;
  const isDeptHead = role === 'dept_head' && currentUser?.departmentId === ticket.departmentId;
  const isAdmin = role === 'root_admin';
  const isInDept = currentUser?.departmentId === ticket.departmentId;
  const isFinance = ticket.departmentName?.toLowerCase().includes('finance') ?? false;

  const canAccept = ticket.status === 'open' && isInDept && !ticket.assigneeId;
  const canTransfer = isAssignee || isDeptHead || isAdmin;
  const canResolve = ticket.status === 'in_progress' && (isAssignee || isDeptHead);
  const canEscalate = isDeptHead && ticket.status === 'in_progress';
  const canClose = (isAdmin || isDeptHead) && ticket.status === 'resolved';
  const canInitiatePayment = isFinance && (isDeptHead || isAssignee) && ticket.status === 'resolved';

  /** Direct status changes from the badge are confirmed too. */
  function handleStatusChange(newStatus: TicketStatus) {
    if (newStatus !== ticket!.status) setStatusChange(newStatus);
  }

  function confirmStatusChange() {
    if (!statusChange) return;
    updateTicket(ticket!.id, { status: statusChange });
    recordAudit({ action: 'update', entityType: 'ticket', entityId: ticket!.id, body: { status: statusChange } });
    setStatusChange(null);
  }

  function ask(action: TicketAction) {
    setPending({ action, note: '' });
  }

  function runPendingAction() {
    if (!pending) return;
    const note = pending.note.trim() || undefined;
    if (pending.action === 'accept') acceptTicket(ticket!.id);
    if (pending.action === 'resolve') resolveTicket(ticket!.id, note);
    if (pending.action === 'escalate') escalateTicket(ticket!.id, note);
    if (pending.action === 'close') closeTicket(ticket!.id);
    setPending(null);
  }

  function startEditTitle() {
    setTitleDraft(ticket!.title);
    setEditingTitle(true);
  }

  function saveTitle() {
    if (titleDraft.trim()) updateTicket(ticket!.id, { title: titleDraft.trim() });
    setEditingTitle(false);
  }

  function cancelEditTitle() {
    setEditingTitle(false);
  }

  const canEditTitle = isAssignee || isDeptHead || isAdmin;

  return (
    <div className="flex flex-col gap-5 p-6 max-w-350 my-0 mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <button type="button" className="inline-flex items-center gap-1 text-sm text-text-secondary bg-transparent border-0 cursor-pointer p-0 transition-colors duration-100 ease-ui hover:text-primary" onClick={() => navigate('/tickets')}>
          <ArrowLeft size={14} aria-hidden="true" />
          Tickets
        </button>
        <span className="text-text-disabled text-sm">/</span>
        <span className="text-sm font-medium text-text-primary font-mono">#{ticket.id.toUpperCase()}</span>
      </div>

      <div className="grid grid-cols-[1fr_420px] gap-6 items-start [@media(max-width:1100px)]:grid-cols-[1fr]">
        {/* Left Panel */}
        <div className="flex flex-col gap-5">
          {/* Title */}
          <div className="flex items-center gap-3">
            {editingTitle ? (
              <div className="flex items-center gap-2 flex-1">
                <input
                  className="flex-1 text-xl font-bold text-text-primary border border-border-focus rounded-md py-2 px-3 bg-bg-elevated shadow-(--shadow-focus) outline-none"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  autoFocus
                  onKeyDown={(e) => { if (e.key === 'Enter') saveTitle(); if (e.key === 'Escape') cancelEditTitle(); }}
                />
                <button type="button" className="inline-flex items-center justify-center w-7 h-7 border border-border-default rounded-sm bg-transparent text-text-secondary cursor-pointer shrink-0 transition-all duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={saveTitle} aria-label="Save title"><Check size={14} /></button>
                <button type="button" className="inline-flex items-center justify-center w-7 h-7 border border-border-default rounded-sm bg-transparent text-text-secondary cursor-pointer shrink-0 transition-all duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={cancelEditTitle} aria-label="Cancel edit"><X size={14} /></button>
              </div>
            ) : (
              <>
                <h1 className="text-2xl font-bold text-text-primary m-0 leading-tight flex-1">{ticket.title}</h1>
                {canEditTitle && (
                  <button type="button" className="shrink-0 inline-flex items-center justify-center w-7 h-7 border border-border-default rounded-sm bg-transparent text-text-tertiary cursor-pointer transition-all duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary" onClick={startEditTitle} aria-label="Edit title">
                    <Pencil size={14} />
                  </button>
                )}
              </>
            )}
          </div>

          {/* Description */}
          <div className="bg-bg-subtle rounded-md p-4">
            {ticket.description.split('\n').map((para, i) => (
              <p key={i} className="text-sm text-text-secondary leading-relaxed last:mb-0 mb-2">{para}</p>
            ))}
          </div>

          {/* Status/Priority/Dept row */}
          <div className="flex items-center gap-3 flex-wrap">
            <TicketStatusBadge
              status={ticket.status}
              ticketId={ticket.id}
              onChange={canTransfer ? handleStatusChange : undefined}
              readOnly={!canTransfer}
            />
            <TicketPriorityBadge priority={ticket.priority} />
            {dept && (
              <span className="text-xs font-medium text-text-secondary bg-bg-subtle border border-border-default rounded-full py-[3px] px-3">{dept.name}</span>
            )}
          </div>

          {/* SLA */}
          {dept && (
            <SLACountdown
              createdAt={ticket.createdAt}
              slaDurationMs={dept.sla.resolutionTimeMs}
              variant="bar"
            />
          )}

          {/* Meta grid */}
          <div className="grid grid-cols-[100px_1fr] gap-y-3 gap-x-4 bg-bg-elevated border border-border-default rounded-lg p-4">
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Assignee</span>
            <span className="text-sm text-text-secondary flex items-center">
              {assignee ? (
                <span className="flex items-center gap-2">
                  <Avatar initials={assignee.avatarInitials} color={assignee.avatarColor} size="xs" name={assignee.name} />
                  {assignee.name}
                </span>
              ) : (
                <span className="italic text-text-disabled">Unassigned</span>
              )}
            </span>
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
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Created</span>
            <span className="text-sm text-text-secondary flex items-center">{format(new Date(ticket.createdAt), 'MMM d, yyyy · HH:mm')}</span>
            {ticket.resolvedAt && (
              <>
                <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Resolved</span>
                <span className="text-sm text-text-secondary flex items-center">{format(new Date(ticket.resolvedAt), 'MMM d, yyyy · HH:mm')}</span>
              </>
            )}
            {ticket.closedAt && (
              <>
                <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center">Closed</span>
                <span className="text-sm text-text-secondary flex items-center">{format(new Date(ticket.closedAt), 'MMM d, yyyy · HH:mm')}</span>
              </>
            )}
          </div>

          {/* Linked tickets */}
          <LinkedTickets ticket={ticket} canEdit={canEditTitle} onChanged={() => {}} />

          {/* Transfer history */}
          {ticket.transferHistory.length > 0 && (
            <div className="flex flex-col gap-3">
              <h4 className="text-sm font-semibold text-text-primary m-0">Transfer History</h4>
              <div className="flex flex-col gap-3">
                {ticket.transferHistory.map((tr) => {
                  const fromDept = getDeptById(tr.fromDeptId);
                  const toDept = getDeptById(tr.toDeptId);
                  const byUser = getUserById(tr.byUserId);
                  return (
                    <div key={tr.id} className="flex flex-col gap-1 p-3 bg-bg-subtle rounded-md border-l-3 border-l-status-transferred">
                      <span className="text-sm font-medium text-text-primary">
                        {fromDept?.name ?? tr.fromDeptId} → {toDept?.name ?? tr.toDeptId}
                      </span>
                      <span className="text-xs text-text-tertiary">
                        by {byUser?.name ?? tr.byUserId} · {format(new Date(tr.timestamp), 'MMM d, HH:mm')}
                      </span>
                      {tr.note && <span className="text-xs text-text-secondary italic">{tr.note}</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action bar */}
          <div className="flex flex-wrap gap-3 border-t border-t-border-default pt-4">
            {canAccept && (
              <Button onClick={() => ask('accept')}>Accept Ticket</Button>
            )}
            {canTransfer && (
              <Button variant="secondary" leftIcon={<ArrowRightLeft size={14} />} onClick={transferModal.open}>
                Transfer
              </Button>
            )}
            {canResolve && (
              <Button variant="secondary" leftIcon={<CheckCircle2 size={14} />} onClick={() => ask('resolve')}>
                Mark Resolved
              </Button>
            )}
            {canEscalate && (
              <Button variant="secondary" leftIcon={<TrendingUp size={14} />} onClick={() => ask('escalate')}>
                Escalate
              </Button>
            )}
            {canClose && (
              <Button variant="secondary" leftIcon={<XCircle size={14} />} onClick={() => ask('close')}>
                Close Ticket
              </Button>
            )}
            {canInitiatePayment && (
              <Button leftIcon={<CreditCard size={14} />} onClick={paymentModal.open}>
                Initiate Payment
              </Button>
            )}
            {canReject && (
              <Button variant="danger" leftIcon={<Ban size={14} />} onClick={rejectModal.open}>
                Reject
              </Button>
            )}
          </div>
        </div>

        {/* Right Panel */}
        <div className="bg-bg-elevated border border-border-default rounded-lg p-5 h-[calc(100vh_-_220px)] min-h-125 sticky top-6 overflow-hidden flex flex-col">
          <CommentThread ticketId={ticket.id} comments={ticket.comments} />
        </div>
      </div>

      <TransferModal
        isOpen={transferModal.isOpen}
        onClose={transferModal.close}
        ticketId={ticket.id}
        currentDeptId={ticket.departmentId}
      />
      <PaymentModal
        isOpen={paymentModal.isOpen}
        onClose={paymentModal.close}
        ticketId={ticket.id}
      />
      {pending && (
        <ConfirmDialog
          isOpen
          onClose={() => setPending(null)}
          onConfirm={runPendingAction}
          danger={TICKET_ACTION_COPY[pending.action].danger}
          title={TICKET_ACTION_COPY[pending.action].title}
          description={TICKET_ACTION_COPY[pending.action].description}
          confirmLabel={TICKET_ACTION_COPY[pending.action].confirm}
        >
          {TICKET_ACTION_COPY[pending.action].noteLabel && (
            <textarea
              className="w-full box-border p-3 border border-border-default rounded-md text-sm font-[inherit] text-text-primary bg-bg-elevated resize-y outline-none focus:border-primary"
              placeholder={TICKET_ACTION_COPY[pending.action].noteLabel}
              aria-label={TICKET_ACTION_COPY[pending.action].noteLabel}
              value={pending.note}
              onChange={(e) => setPending((p) => (p ? { ...p, note: e.target.value } : p))}
              rows={3}
            />
          )}
        </ConfirmDialog>
      )}
      <ConfirmDialog
        isOpen={!!statusChange}
        onClose={() => setStatusChange(null)}
        onConfirm={confirmStatusChange}
        title="Change ticket status?"
        description={`Move this ticket from “${ticket.status.replace('_', ' ')}” to “${statusChange?.replace('_', ' ') ?? ''}”. The requestor and assignee will see the new status.`}
        confirmLabel="Change status"
        danger={statusChange === 'closed' || statusChange === 'escalated' || statusChange === 'defaulted'}
      />

      {pending && (
        <ConfirmDialog
          isOpen
          onClose={() => !pending.submitting && setPending(null)}
          onConfirm={runPendingAction}
          loading={pending.submitting}
          danger={TICKET_ACTION_COPY[pending.action].danger}
          title={TICKET_ACTION_COPY[pending.action].title}
          description={TICKET_ACTION_COPY[pending.action].description}
          confirmLabel={TICKET_ACTION_COPY[pending.action].confirm}
        >
          {TICKET_ACTION_COPY[pending.action].noteLabel && (
            <textarea
              className={styles.rejectNoteInput}
              placeholder={TICKET_ACTION_COPY[pending.action].noteLabel}
              aria-label={TICKET_ACTION_COPY[pending.action].noteLabel}
              value={pending.note}
              onChange={(e) => setPending((p) => (p ? { ...p, note: e.target.value } : p))}
              rows={3}
            />
          )}
        </ConfirmDialog>
      )}

      <Modal
        isOpen={rejectModal.isOpen}
        onClose={() => { rejectModal.close(); setReject((s) => ({ ...s, note: '' })); }}
        title="Reject Ticket"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => { rejectModal.close(); setReject((s) => ({ ...s, note: '' })); }} disabled={reject.submitting}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleReject} loading={reject.submitting} disabled={reject.note.trim().length < 5}>
              Confirm Rejection
            </Button>
          </>
        }
      >
        <p className={styles.rejectModalHint}>
          Provide a reason for rejecting this ticket. The requestor will be notified by email.
        </p>
        <textarea
          className={styles.rejectNoteInput}
          placeholder="Enter rejection reason…"
          value={reject.note}
          onChange={(e) => setReject((s) => ({ ...s, note: e.target.value }))}
          rows={4}
          autoFocus
        />
      </Modal>
    </div>
  );
}
