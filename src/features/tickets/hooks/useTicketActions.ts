import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import { ticketsApi } from '@/api/tickets';

type Refresh = () => void;

interface UseTicketActionsReturn {
  acceptTicket: (ticketId: string, onRefresh?: Refresh) => Promise<void>;
  /** The optional note is kept on the ticket's activity thread. */
  resolveTicket: (ticketId: string, note?: string, onRefresh?: Refresh) => Promise<void>;
  closeTicket: (ticketId: string, onRefresh?: Refresh) => Promise<void>;
  escalateTicket: (ticketId: string, note?: string, onRefresh?: Refresh) => Promise<void>;
}

function message(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export function useTicketActions(): UseTicketActionsReturn {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();

  async function acceptTicket(ticketId: string, onRefresh?: Refresh): Promise<void> {
    if (!currentUser) return;
    try {
      await ticketsApi.assign(ticketId, currentUser.id);
      toast({ type: 'success', message: 'Ticket accepted and assigned to you.' });
      onRefresh?.();
    } catch (err) {
      toast({ type: 'error', message: message(err, 'Failed to accept ticket.') });
    }
  }

  async function resolveTicket(ticketId: string, note?: string, onRefresh?: Refresh): Promise<void> {
    try {
      await ticketsApi.resolve(ticketId, note?.trim() ?? '');
      toast({ type: 'success', message: 'Ticket marked as resolved.' });
      onRefresh?.();
    } catch (err) {
      toast({ type: 'error', message: message(err, 'Failed to resolve ticket.') });
    }
  }

  async function closeTicket(ticketId: string, onRefresh?: Refresh): Promise<void> {
    try {
      await ticketsApi.close(ticketId);
      toast({ type: 'success', message: 'Ticket closed.' });
      onRefresh?.();
    } catch (err) {
      toast({ type: 'error', message: message(err, 'Failed to close ticket.') });
    }
  }

  async function escalateTicket(ticketId: string, note?: string, onRefresh?: Refresh): Promise<void> {
    try {
      await ticketsApi.escalate(ticketId, note?.trim() ?? '');
      toast({ type: 'success', message: 'Ticket escalated.' });
      onRefresh?.();
    } catch (err) {
      toast({ type: 'error', message: message(err, 'Failed to escalate ticket.') });
    }
  }

  return { acceptTicket, resolveTicket, closeTicket, escalateTicket };
}
