import { useTicketStore } from '../../../store/ticketStore';
import { useAuthStore } from '../../../store/authStore';
import { useToast } from '../../../hooks/useToast';
import { recordAudit } from '../../../store/auditStore';
import type { Comment } from '../../../types/index';

interface UseTicketActionsReturn {
  acceptTicket: (ticketId: string) => void;
  resolveTicket: (ticketId: string, note?: string) => void;
  closeTicket: (ticketId: string) => void;
  escalateTicket: (ticketId: string, note?: string) => void;
}

export function useTicketActions(): UseTicketActionsReturn {
  const updateTicket = useTicketStore((s) => s.updateTicket);
  const addComment = useTicketStore((s) => s.addComment);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();

  /** Notes given in a confirmation are kept on the ticket's activity thread. */
  function logActivity(ticketId: string, text: string): void {
    if (!currentUser) return;
    const entry: Comment = {
      id: `c-act-${ticketId}-${Date.now()}`,
      ticketId,
      authorId: currentUser.id,
      content: '',
      createdAt: new Date().toISOString(),
      updatedAt: null,
      isEdited: false,
      replyToId: null,
      reactions: [],
      attachments: [],
      isActivityEntry: true,
      activityText: text,
    };
    addComment(ticketId, entry);
  }

  function acceptTicket(ticketId: string): void {
    if (!currentUser) return;
    updateTicket(ticketId, { assigneeId: currentUser.id, status: 'in_progress' });
    recordAudit({ action: 'assign', entityType: 'ticket', entityId: ticketId, body: { assigneeId: currentUser.id } });
    toast({ type: 'success', message: 'Ticket accepted and assigned to you.' });
  }

  function resolveTicket(ticketId: string, note?: string): void {
    updateTicket(ticketId, { status: 'resolved', resolvedAt: new Date().toISOString() });
    if (note) logActivity(ticketId, `Resolved: ${note}`);
    recordAudit({ action: 'resolve', entityType: 'ticket', entityId: ticketId, body: note ? { resolutionNote: note } : undefined });
    toast({ type: 'success', message: 'Ticket marked as resolved.' });
  }

  function closeTicket(ticketId: string): void {
    updateTicket(ticketId, { status: 'closed', closedAt: new Date().toISOString() });
    recordAudit({ action: 'close', entityType: 'ticket', entityId: ticketId });
    toast({ type: 'success', message: 'Ticket closed.' });
  }

  function escalateTicket(ticketId: string, note?: string): void {
    updateTicket(ticketId, { status: 'escalated' });
    if (note) logActivity(ticketId, `Escalated: ${note}`);
    recordAudit({ action: 'escalate', entityType: 'ticket', entityId: ticketId, body: note ? { note } : undefined });
    toast({ type: 'success', message: 'Ticket escalated.' });
  }

  return { acceptTicket, resolveTicket, closeTicket, escalateTicket };
}
