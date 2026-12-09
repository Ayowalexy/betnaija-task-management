import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowLeft, ArrowRightLeft, TrendingUp, CheckCircle2, XCircle, CreditCard, Pencil, Check, X, Paperclip, Ban } from 'lucide-react';
import type { Ticket, TicketPriority, TicketStatus } from '@/types/index';
import { Button, Avatar, Modal } from '@/components/ui/index';
import { SLACountdown } from '@/components/shared/SLACountdown';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useAuthStore } from '@/store/authStore';
import { useModal } from '@/hooks/useModal';
import { useToast } from '@/hooks/useToast';
import { useChangeTicketStatus, useRejectTicket, useSetTicketPriority, useUpdateTicket } from '@/queries/tickets';
import { useTicketActions } from '../hooks/useTicketActions';
import { STATUS_TRANSITIONS } from '../types';
import { TicketStatusBadge } from './TicketStatusBadge';
import { PRIORITY_LABELS } from './TicketPriorityBadge';
import { TicketPriorityControl } from './TicketPriorityControl';
import { CommentThread } from './CommentThread';
import { TransferModal } from './TransferModal';
import { PaymentModal } from './PaymentModal';
import { LinkedTickets } from './LinkedTickets';
import { TICKET_ACTION_COPY } from './ticketActionCopy';
import type { TicketAction } from './ticketActionCopy';

const DEFAULT_AVATAR_COLOR = '#4F6EF7';
const MIN_REJECT_REASON = 5;
/** Statuses with no SLA clock left to watch. */
const TERMINAL: TicketStatus[] = ['resolved', 'closed', 'rejected'];
/** Moves the status menu makes directly (PATCH /tickets/:id/status); the rest go through their own action. */
const SIMPLE_STATUSES = ['open', 'in_progress', 'pending'] as const;
type SimpleStatus = (typeof SIMPLE_STATUSES)[number];
const isSimpleStatus = (s: TicketStatus): s is SimpleStatus => (SIMPLE_STATUSES as readonly string[]).includes(s);

const META_LABEL = 'text-xs font-medium text-text-tertiary uppercase tracking-wider flex items-center';
const META_VALUE = 'text-sm text-text-secondary flex items-center';
const ICON_BTN = 'inline-flex items-center justify-center w-7 h-7 border border-border-default rounded-sm bg-transparent text-text-secondary cursor-pointer shrink-0 transition-all duration-100 ease-ui hover:bg-bg-subtle hover:text-text-primary';
const NOTE_INPUT = 'w-full box-border p-3 border border-border-default rounded-md text-sm font-[inherit] text-text-primary bg-bg-elevated resize-y outline-none focus:border-primary';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const statusLabel = (s: string) => s.replace('_', ' ');

interface TicketDetailProps {
  ticket: Ticket;
}

export function TicketDetail({ ticket }: TicketDetailProps) {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();
  const { acceptTicket, resolveTicket, closeTicket, escalateTicket } = useTicketActions();
  const transferModal = useModal();
  const paymentModal = useModal();
  const rejectModal = useModal();
  const changeStatus = useChangeTicketStatus();
  const rejectTicket = useRejectTicket();
  const updateTicket = useUpdateTicket();
  const setPriority = useSetTicketPriority();
  const [priorityChange, setPriorityChange] = useState<TicketPriority | null>(null);
  const [titleEdit, setTitleEdit] = useState({ editing: false, draft: '' });
  const [pending, setPending] = useState<{ action: TicketAction; note: string; submitting: boolean } | null>(null);
  const [statusChange, setStatusChange] = useState<SimpleStatus | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  // ── Permissions: mirror assertCapability / STATUS_TRANSITIONS / reject() in tickets.service.ts ──
  const role = currentUser?.role;
  const isAdmin = role === 'root_admin';
  const isDeptHead = role === 'dept_head' && !!currentUser?.departmentId && currentUser.departmentId === ticket.departmentId;
  const isAssignee = !!currentUser && currentUser.id === ticket.assigneeId;
  const isInDept = !!currentUser?.departmentId && currentUser.departmentId === ticket.departmentId;
  const isFinance = ticket.departmentName?.toLowerCase().includes('finance') ?? false;

  /** Root admin and the ticket's department head can do everything. */
  const canManage = isAdmin || isDeptHead;
  /** The assignee can also edit, transfer, resolve and change status. */
  const canWork = canManage || isAssignee;
  const allowed = STATUS_TRANSITIONS[ticket.status];

  const canAccept = ticket.status === 'open' && !ticket.assigneeId && isInDept;
  const canTransfer = canWork && allowed.includes('transferred');
  const canResolve = canWork && allowed.includes('resolved');
  const canEscalate = canManage && allowed.includes('escalated');
  const canClose = canManage && ticket.status === 'resolved';
  // Payments: admins and department heads only (payments controller).
  const canInitiatePayment = isFinance && canManage && ticket.status === 'resolved';
  const canReject =
    !TERMINAL.includes(ticket.status) && (canManage || (role === 'team_member' && isAssignee));
  const canEditTitle = canWork;
  // Priority belongs to the department head (and root admin); it can only go up once set.
  const priorityConfirmed = ticket.priorityConfirmed !== false;
  const canSetPriority = canManage && !TERMINAL.includes(ticket.status);

  const statusOptions = allowed.filter((s) => (s === 'escalated' || s === 'closed' ? canManage : canWork));

  // ── Status menu ──
  function handleStatusChange(next: TicketStatus) {
    if (next === ticket.status) return;
    if (next === 'transferred') transferModal.open();
    else if (next === 'resolved') ask('resolve');
    else if (next === 'escalated') ask('escalate');
    else if (next === 'closed') ask('close');
    else if (isSimpleStatus(next)) setStatusChange(next);
  }

  function confirmStatusChange() {
    if (!statusChange) return;
    const to = statusChange;
    changeStatus.mutate(
      { id: ticket.id, status: to },
      {
        onSuccess: () => {
          toast({ type: 'success', message: `Status changed to ${statusLabel(to)}.` });
          setStatusChange(null);
        },
        onError: (err) => toast({ type: 'error', message: err.message || 'Failed to change status.' }),
      },
    );
  }

  function confirmPriorityChange() {
    if (!priorityChange) return;
    const to = priorityChange;
    setPriority.mutate(
      { id: ticket.id, priority: to },
      {
        onSuccess: () => {
          toast({ type: 'success', message: priorityConfirmed ? `Priority raised to ${PRIORITY_LABELS[to]}.` : `Priority set to ${PRIORITY_LABELS[to]}.` });
          setPriorityChange(null);
        },
        onError: (err) => toast({ type: 'error', message: err.message || 'Failed to change the priority.' }),
      },
    );
  }

  // ── Confirmed actions (TICKET_ACTION_COPY) ──
  function ask(action: TicketAction) {
    setPending({ action, note: '', submitting: false });
  }

  async function runPendingAction() {
    if (!pending) return;
    const note = pending.note.trim() || undefined;
    setPending((p) => (p ? { ...p, submitting: true } : p));
    // The actions toast success/failure themselves; the mutations refresh the ticket and lists.
    if (pending.action === 'accept') await acceptTicket(ticket.id);
    if (pending.action === 'resolve') await resolveTicket(ticket.id, note);
    if (pending.action === 'escalate') await escalateTicket(ticket.id, note);
    if (pending.action === 'close') await closeTicket(ticket.id);
    setPending(null);
  }

  // ── Rejection ──
  function closeReject() {
    if (rejectTicket.isPending) return;
    rejectModal.close();
    setRejectNote('');
  }

  function handleReject() {
    const note = rejectNote.trim();
    if (note.length < MIN_REJECT_REASON) return;
    rejectTicket.mutate(
      { id: ticket.id, note },
      {
        onSuccess: () => {
          toast({ type: 'success', message: 'Ticket rejected. The requestor has been notified.' });
          rejectModal.close();
          setRejectNote('');
        },
        onError: (err) => toast({ type: 'error', message: err.message || 'Failed to reject ticket.' }),
      },
    );
  }

  // ── Title ──
  function startEditTitle() {
    setTitleEdit({ editing: true, draft: ticket.title });
  }

  function cancelEditTitle() {
    setTitleEdit((s) => ({ ...s, editing: false }));
  }

  function saveTitle() {
    const title = titleEdit.draft.trim();
    if (!title || title === ticket.title) {
      cancelEditTitle();
      return;
    }
    updateTicket.mutate(
      { id: ticket.id, updates: { title } },
      {
        onSuccess: () => {
          toast({ type: 'success', message: 'Title updated.' });
          setTitleEdit({ editing: false, draft: '' });
        },
        onError: (err) => toast({ type: 'error', message: err.message || 'Failed to update title.' }),
      },
    );
  }

  const requestor = ticket.requestor;
  const pendingCopy = pending ? TICKET_ACTION_COPY[pending.action] : null;

  return (
    <div className="flex flex-col gap-5 p-6 max-w-350 my-0 mx-auto">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <button type="button" className="inline-flex items-center gap-1 text-sm text-text-secondary bg-transparent border-0 cursor-pointer p-0 transition-colors duration-100 ease-ui hover:text-primary" onClick={() => navigate('/tickets')}>
          <ArrowLeft size={14} aria-hidden="true" />
          Tickets
        </button>
        <span className="text-text-disabled text-sm">/</span>
        <span className="text-sm font-medium text-text-primary font-mono" title={ticket.id}>#{ticket.id.slice(0, 8).toUpperCase()}</span>
      </div>

      <div className="grid grid-cols-[1fr_420px] gap-6 items-start [@media(max-width:1100px)]:grid-cols-[1fr]">
        {/* Left Panel */}
        <div className="flex flex-col gap-5">
          {/* Title */}
          <div className="flex items-center gap-3">
            {titleEdit.editing ? (
              <div className="flex items-center gap-2 flex-1">
                <input
                  className="flex-1 text-xl font-bold text-text-primary border border-border-focus rounded-md py-2 px-3 bg-bg-elevated shadow-(--shadow-focus) outline-none"
                  value={titleEdit.draft}
                  onChange={(e) => setTitleEdit((s) => ({ ...s, draft: e.target.value }))}
                  disabled={updateTicket.isPending}
                  autoFocus
                  aria-label="Ticket title"
                  onKeyDown={(e) => { if (e.key === 'Enter') saveTitle(); if (e.key === 'Escape') cancelEditTitle(); }}
                />
                <button type="button" className={ICON_BTN} onClick={saveTitle} disabled={updateTicket.isPending} aria-label="Save title"><Check size={14} /></button>
                <button type="button" className={ICON_BTN} onClick={cancelEditTitle} disabled={updateTicket.isPending} aria-label="Cancel edit"><X size={14} /></button>
              </div>
            ) : (
              <>
                <h1 className="text-2xl font-bold text-text-primary m-0 leading-tight flex-1">{ticket.title}</h1>
                {canEditTitle && (
                  <button type="button" className={ICON_BTN} onClick={startEditTitle} aria-label="Edit title">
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

          {/* Rejection note */}
          {ticket.status === 'rejected' && (
            <div className="flex items-start gap-3 p-4 rounded-md bg-status-rejected-bg border-l-3 border-l-status-rejected" role="note">
              <Ban size={15} className="text-status-rejected-text shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-1 min-w-0">
                <span className="text-sm font-semibold text-status-rejected-text">
                  {ticket.rejectionNote ? 'Rejected' : 'This ticket was rejected.'}
                </span>
                {ticket.rejectionNote && (
                  <p className="m-0 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{ticket.rejectionNote}</p>
                )}
              </div>
            </div>
          )}

          {/* Attachments */}
          {ticket.attachments.length > 0 && (
            <div className="flex flex-col gap-3">
              <h4 className="text-sm font-semibold text-text-primary m-0">Attachments</h4>
              <div className="flex flex-col gap-2">
                {ticket.attachments.map((a) => (
                  <a
                    key={a.id}
                    href={a.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={a.name}
                    className="flex items-center gap-2 py-2 px-3 bg-bg-subtle border border-border-default rounded-md text-xs no-underline transition-colors duration-100 ease-ui hover:border-border-strong"
                  >
                    <Paperclip size={13} className="text-text-tertiary shrink-0" aria-hidden="true" />
                    <span className="flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-primary font-medium">{a.name}</span>
                    {a.sizeBytes > 0 && <span className="text-text-tertiary shrink-0">{formatBytes(a.sizeBytes)}</span>}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Status/Priority/Dept row */}
          <div className="flex items-center gap-3 flex-wrap">
            <TicketStatusBadge
              status={ticket.status}
              ticketId={ticket.id}
              options={statusOptions}
              onChange={statusOptions.length ? handleStatusChange : undefined}
              readOnly={!statusOptions.length}
            />
            <TicketPriorityControl
              priority={ticket.priority}
              confirmed={priorityConfirmed}
              canChange={canSetPriority}
              onChange={setPriorityChange}
            />
            {ticket.departmentName && (
              <span className="text-xs font-medium text-text-secondary bg-bg-subtle border border-border-default rounded-full py-[3px] px-3">{ticket.departmentName}</span>
            )}
            {ticket.requestType && (
              <span className="text-xs text-text-tertiary">{ticket.requestType.name}</span>
            )}
          </div>

          {/* SLA */}
          {ticket.slaResolutionDeadline && !TERMINAL.includes(ticket.status) && (
            <SLACountdown deadline={ticket.slaResolutionDeadline} createdAt={ticket.createdAt} variant="bar" />
          )}

          {/* Meta grid */}
          <div className="grid grid-cols-[100px_1fr] gap-y-3 gap-x-4 bg-bg-elevated border border-border-default rounded-lg p-4">
            <span className={META_LABEL}>Assignee</span>
            <span className={META_VALUE}>
              {ticket.assigneeName ? (
                <span className="flex items-center gap-2">
                  <Avatar
                    initials={ticket.assigneeInitials ?? ticket.assigneeName.slice(0, 2).toUpperCase()}
                    color={ticket.assigneeColor ?? DEFAULT_AVATAR_COLOR}
                    size="xs"
                    name={ticket.assigneeName}
                  />
                  {ticket.assigneeName}
                </span>
              ) : (
                <span className="italic text-text-disabled">Unassigned</span>
              )}
            </span>
            <span className={META_LABEL}>Requestor</span>
            <span className={META_VALUE}>
              {requestor ? (
                <span className="flex items-center gap-2">
                  <Avatar initials={requestor.avatarInitials} color={requestor.avatarColor} size="xs" name={requestor.name} />
                  <span>
                    <span className="block font-medium text-text-primary text-sm">{requestor.name}</span>
                    <span className="block text-xs text-text-tertiary">{requestor.email}</span>
                    {requestor.departmentName && (
                      <span className="block text-xs text-text-tertiary">{requestor.departmentName}</span>
                    )}
                  </span>
                </span>
              ) : (ticket.requestorName ?? '—')}
            </span>
            <span className={META_LABEL}>Created</span>
            <span className={META_VALUE}>{format(new Date(ticket.createdAt), 'MMM d, yyyy · HH:mm')}</span>
            {ticket.resolvedAt && (
              <>
                <span className={META_LABEL}>Resolved</span>
                <span className={META_VALUE}>{format(new Date(ticket.resolvedAt), 'MMM d, yyyy · HH:mm')}</span>
              </>
            )}
            {ticket.closedAt && (
              <>
                <span className={META_LABEL}>Closed</span>
                <span className={META_VALUE}>{format(new Date(ticket.closedAt), 'MMM d, yyyy · HH:mm')}</span>
              </>
            )}
          </div>

          {/* Linked tickets */}
          <LinkedTickets ticket={ticket} canEdit={canEditTitle} />

          {/* Transfer history */}
          {ticket.transferHistory.length > 0 && (
            <div className="flex flex-col gap-3">
              <h4 className="text-sm font-semibold text-text-primary m-0">Transfer History</h4>
              <div className="flex flex-col gap-3">
                {ticket.transferHistory.map((tr) => (
                  <div key={tr.id} className="flex flex-col gap-1 p-3 bg-bg-subtle rounded-md border-l-3 border-l-status-transferred">
                    <span className="text-sm font-medium text-text-primary">
                      {tr.fromDeptName ?? 'Unknown department'} → {tr.toDeptName ?? 'Unknown department'}
                    </span>
                    <span className="text-xs text-text-tertiary">
                      by {tr.byUserName ?? 'Unknown user'} · {format(new Date(tr.timestamp), 'MMM d, HH:mm')}
                    </span>
                    {tr.note && <span className="text-xs text-text-secondary italic">{tr.note}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action bar */}
          {(canAccept || canTransfer || canResolve || canEscalate || canClose || canInitiatePayment || canReject) && (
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
          )}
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
      {pending && pendingCopy && (
        <ConfirmDialog
          isOpen
          onClose={() => !pending.submitting && setPending(null)}
          onConfirm={() => void runPendingAction()}
          loading={pending.submitting}
          danger={pendingCopy.danger}
          title={pendingCopy.title}
          description={pendingCopy.description}
          confirmLabel={pendingCopy.confirm}
        >
          {pendingCopy.noteLabel && (
            <textarea
              className={NOTE_INPUT}
              placeholder={pendingCopy.noteLabel}
              aria-label={pendingCopy.noteLabel}
              value={pending.note}
              onChange={(e) => setPending((p) => (p ? { ...p, note: e.target.value } : p))}
              rows={3}
            />
          )}
        </ConfirmDialog>
      )}
      <ConfirmDialog
        isOpen={!!statusChange}
        onClose={() => !changeStatus.isPending && setStatusChange(null)}
        onConfirm={confirmStatusChange}
        loading={changeStatus.isPending}
        title="Change ticket status?"
        description={`Move this ticket from “${statusLabel(ticket.status)}” to “${statusChange ? statusLabel(statusChange) : ''}”. The requestor and assignee will see the new status.`}
        confirmLabel="Change status"
      />
      <ConfirmDialog
        isOpen={!!priorityChange}
        onClose={() => !setPriority.isPending && setPriorityChange(null)}
        onConfirm={confirmPriorityChange}
        loading={setPriority.isPending}
        title={priorityConfirmed ? 'Raise priority?' : 'Set priority?'}
        description={
          priorityConfirmed
            ? `Raise this ticket from ${PRIORITY_LABELS[ticket.priority]} to ${priorityChange ? PRIORITY_LABELS[priorityChange] : ''}. Priority can't be lowered again afterwards. The requestor and assignee will be notified.`
            : `Set this custom request to ${priorityChange ? PRIORITY_LABELS[priorityChange] : ''} priority. After this it can only be raised. The requestor and assignee will be notified.`
        }
        confirmLabel={priorityConfirmed ? 'Raise priority' : 'Set priority'}
      />
      <Modal
        isOpen={rejectModal.isOpen}
        onClose={closeReject}
        title="Reject Ticket"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={closeReject} disabled={rejectTicket.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleReject}
              loading={rejectTicket.isPending}
              disabled={rejectNote.trim().length < MIN_REJECT_REASON}
            >
              Confirm Rejection
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-text-secondary leading-relaxed">
            Give a reason for rejecting this ticket. The requestor will be notified and will see this reason on the ticket.
          </p>
          <textarea
            className={NOTE_INPUT}
            placeholder="Reason for rejecting (at least 5 characters)…"
            aria-label="Rejection reason"
            value={rejectNote}
            onChange={(e) => setRejectNote(e.target.value)}
            rows={4}
            autoFocus
          />
        </div>
      </Modal>
    </div>
  );
}
