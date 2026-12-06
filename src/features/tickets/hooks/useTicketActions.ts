import { useTicketStore } from '../../../store/ticketStore';
import { useAuthStore } from '../../../store/authStore';
import { pushNotification } from '../../../store/notificationStore';
import { useToast } from '../../../hooks/useToast';
import { recordAudit } from '../../../store/auditStore';
import { USERS } from '../../../mocks/users';

interface UseTicketActionsReturn {
  acceptTicket: (ticketId: string) => Promise<void>;
  /** The optional note is kept on the ticket's activity thread. */
  resolveTicket: (ticketId: string, note?: string) => Promise<void>;
  closeTicket: (ticketId: string) => Promise<void>;
  escalateTicket: (ticketId: string, note?: string) => Promise<void>;
  /** True while any of the actions is in flight (always false on the mock build). */
  isPending: boolean;
}

/**
 * Ticket workflow actions with their success toasts — the mock counterpart of the API build's
 * mutations. Each one records an activity entry worded like the backend's, an audit entry, and
 * the notification the backend would send.
 */
export function useTicketActions(): UseTicketActionsReturn {
  const updateTicket = useTicketStore((s) => s.updateTicket);
  const logActivity = useTicketStore((s) => s.logActivity);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();

  const find = (id: string) => useTicketStore.getState().tickets.find((t) => t.id === id);

  async function acceptTicket(ticketId: string): Promise<void> {
    const ticket = find(ticketId);
    if (!currentUser || !ticket) return;
    updateTicket(ticketId, { assigneeId: currentUser.id, status: 'in_progress' });
    logActivity(ticketId, currentUser.id, `Ticket assigned to ${currentUser.name} by ${currentUser.name}`);
    recordAudit({ action: 'assign', entityType: 'ticket', entityId: ticketId, body: { assigneeId: currentUser.id } });
    if (ticket.requestorId !== currentUser.id) {
      pushNotification({
        userId: ticket.requestorId,
        type: 'ticket_accepted',
        title: 'Your ticket has been accepted',
        message: `Your ticket "${ticket.title}" has been accepted and is now being handled by ${currentUser.name}.`,
        ticketId,
      });
    }
    toast({ type: 'success', message: 'Ticket accepted and assigned to you.' });
  }

  async function resolveTicket(ticketId: string, note?: string): Promise<void> {
    const ticket = find(ticketId);
    if (!currentUser || !ticket) return;
    const n = note?.trim() ?? '';
    updateTicket(ticketId, { status: 'resolved', resolvedAt: new Date().toISOString() });
    logActivity(ticketId, currentUser.id, `Ticket resolved by ${currentUser.name}.${n ? ` ${n}` : ''}`);
    recordAudit({ action: 'resolve', entityType: 'ticket', entityId: ticketId, body: n ? { resolutionNote: n } : undefined });
    pushNotification({
      userId: ticket.requestorId,
      type: 'ticket_resolved',
      title: 'Your ticket has been resolved',
      message: `Great news! Your ticket "${ticket.title}" has been resolved. If you need further assistance, feel free to open a new ticket.`,
      ticketId,
    });
    toast({ type: 'success', message: 'Ticket marked as resolved.' });
  }

  async function closeTicket(ticketId: string): Promise<void> {
    if (!currentUser || !find(ticketId)) return;
    updateTicket(ticketId, { status: 'closed', closedAt: new Date().toISOString() });
    logActivity(ticketId, currentUser.id, `Ticket closed by ${currentUser.name}.`);
    recordAudit({ action: 'close', entityType: 'ticket', entityId: ticketId });
    toast({ type: 'success', message: 'Ticket closed.' });
  }

  async function escalateTicket(ticketId: string, note?: string): Promise<void> {
    const ticket = find(ticketId);
    if (!currentUser || !ticket) return;
    const n = note?.trim() ?? '';
    // As the API does: escalation also raises the priority to critical and alerts the admins.
    updateTicket(ticketId, { status: 'escalated', priority: 'critical' });
    logActivity(ticketId, currentUser.id, `Ticket escalated by ${currentUser.name}.${n ? ` Note: ${n}` : ''}`);
    recordAudit({ action: 'escalate', entityType: 'ticket', entityId: ticketId, body: n ? { note: n } : undefined });
    USERS.filter((u) => u.role === 'root_admin' && u.status === 'active').forEach((admin) =>
      pushNotification({
        userId: admin.id,
        type: 'ticket_escalated',
        title: 'Ticket escalated — action required',
        message: `Ticket "${ticket.title}" has been escalated and marked as critical priority. Immediate attention is required.`,
        ticketId,
      }),
    );
    toast({ type: 'success', message: 'Ticket escalated.' });
  }

  return { acceptTicket, resolveTicket, closeTicket, escalateTicket, isPending: false };
}
