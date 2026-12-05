import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import { useAssignTicket, useCloseTicket, useEscalateTicket, useResolveTicket } from '@/queries/tickets';

interface UseTicketActionsReturn {
  acceptTicket: (ticketId: string) => Promise<void>;
  /** The optional note is kept on the ticket's activity thread. */
  resolveTicket: (ticketId: string, note?: string) => Promise<void>;
  closeTicket: (ticketId: string) => Promise<void>;
  escalateTicket: (ticketId: string, note?: string) => Promise<void>;
  /** True while any of the actions is in flight. */
  isPending: boolean;
}

function message(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * Ticket workflow actions with their success/error toasts. The mutations refresh the ticket,
 * the lists and the dashboard counts themselves (see AFFECTS.tickets).
 */
export function useTicketActions(): UseTicketActionsReturn {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();
  const assign = useAssignTicket();
  const resolve = useResolveTicket();
  const close = useCloseTicket();
  const escalate = useEscalateTicket();

  async function run(action: () => Promise<unknown>, success: string, failure: string): Promise<void> {
    try {
      await action();
      toast({ type: 'success', message: success });
    } catch (err) {
      toast({ type: 'error', message: message(err, failure) });
    }
  }

  async function acceptTicket(ticketId: string): Promise<void> {
    if (!currentUser) return;
    await run(() => assign.mutateAsync({ id: ticketId, assigneeId: currentUser.id }), 'Ticket accepted and assigned to you.', 'Failed to accept ticket.');
  }

  async function resolveTicket(ticketId: string, note?: string): Promise<void> {
    await run(() => resolve.mutateAsync({ id: ticketId, note: note?.trim() ?? '' }), 'Ticket marked as resolved.', 'Failed to resolve ticket.');
  }

  async function closeTicket(ticketId: string): Promise<void> {
    await run(() => close.mutateAsync(ticketId), 'Ticket closed.', 'Failed to close ticket.');
  }

  async function escalateTicket(ticketId: string, note?: string): Promise<void> {
    await run(() => escalate.mutateAsync({ id: ticketId, note: note?.trim() ?? '' }), 'Ticket escalated.', 'Failed to escalate ticket.');
  }

  return {
    acceptTicket,
    resolveTicket,
    closeTicket,
    escalateTicket,
    isPending: assign.isPending || resolve.isPending || close.isPending || escalate.isPending,
  };
}
