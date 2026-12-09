import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ticketsApi } from '@/api/tickets';
import type { CreateCommentPayload, CreateTicketPayload } from '@/api/tickets';
import type { TicketPriority } from '@/types/index';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

type ListParams = Parameters<typeof ticketsApi.list>[0];

/** Paginated ticket list; the previous page stays on screen while the next one loads. */
export function useTickets(params: ListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.tickets.list(params),
    queryFn: () => ticketsApi.list(params),
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useTicket(id: string | undefined) {
  return useQuery({
    queryKey: qk.tickets.detail(id ?? ''),
    queryFn: () => ticketsApi.get(id!),
    enabled: !!id,
  });
}

/** Latest comments/activity on tickets the user can see (dashboards). */
export function useTicketActivity(limit = 5) {
  return useQuery({ queryKey: qk.tickets.activity(limit), queryFn: () => ticketsApi.activity(limit) });
}

export function useCreateTicket() {
  return useApiMutation((payload: CreateTicketPayload) => ticketsApi.create(payload), { invalidates: AFFECTS.tickets });
}

export function useUpdateTicket() {
  return useApiMutation(
    ({ id, updates }: { id: string; updates: Parameters<typeof ticketsApi.update>[1] }) => ticketsApi.update(id, updates),
    { invalidates: AFFECTS.tickets },
  );
}

export function useSetTicketPriority() {
  return useApiMutation(({ id, priority }: { id: string; priority: TicketPriority }) => ticketsApi.setPriority(id, priority), {
    invalidates: AFFECTS.tickets,
  });
}

export function useLinkTicket() {
  return useApiMutation(({ id, linkedTicketId }: { id: string; linkedTicketId: string }) => ticketsApi.link(id, linkedTicketId), {
    invalidates: [qk.tickets.all],
  });
}

export function useUnlinkTicket() {
  return useApiMutation(({ id, linkedTicketId }: { id: string; linkedTicketId: string }) => ticketsApi.unlink(id, linkedTicketId), {
    invalidates: [qk.tickets.all],
  });
}

export function useAssignTicket() {
  return useApiMutation(({ id, assigneeId }: { id: string; assigneeId: string }) => ticketsApi.assign(id, assigneeId), {
    invalidates: AFFECTS.tickets,
  });
}

export function useTransferTicket() {
  return useApiMutation(
    ({ id, toDepartmentId, note }: { id: string; toDepartmentId: string; note: string }) => ticketsApi.transfer(id, toDepartmentId, note),
    { invalidates: AFFECTS.tickets },
  );
}

export function useEscalateTicket() {
  return useApiMutation(({ id, note }: { id: string; note: string }) => ticketsApi.escalate(id, note), { invalidates: AFFECTS.tickets });
}

export function useResolveTicket() {
  return useApiMutation(({ id, note }: { id: string; note: string }) => ticketsApi.resolve(id, note), { invalidates: AFFECTS.tickets });
}

export function useCloseTicket() {
  return useApiMutation((id: string) => ticketsApi.close(id), { invalidates: AFFECTS.tickets });
}

export function useChangeTicketStatus() {
  return useApiMutation(
    ({ id, status }: { id: string; status: Parameters<typeof ticketsApi.changeStatus>[1] }) => ticketsApi.changeStatus(id, status),
    { invalidates: AFFECTS.tickets },
  );
}

export function useRejectTicket() {
  return useApiMutation(({ id, note }: { id: string; note: string }) => ticketsApi.reject(id, note), { invalidates: AFFECTS.tickets });
}

export function useAddComment() {
  return useApiMutation(
    ({ ticketId, payload }: { ticketId: string; payload: CreateCommentPayload }) => ticketsApi.addComment(ticketId, payload),
    { invalidates: AFFECTS.comments },
  );
}

export function useUpdateComment() {
  return useApiMutation(
    ({ ticketId, commentId, content }: { ticketId: string; commentId: string; content: string }) =>
      ticketsApi.updateComment(ticketId, commentId, content),
    { invalidates: AFFECTS.comments },
  );
}

export function useDeleteComment() {
  return useApiMutation(
    ({ ticketId, commentId }: { ticketId: string; commentId: string }) => ticketsApi.deleteComment(ticketId, commentId),
    { invalidates: AFFECTS.comments },
  );
}

export function useToggleReaction() {
  return useApiMutation(
    ({ ticketId, commentId, emoji }: { ticketId: string; commentId: string; emoji: string }) =>
      ticketsApi.toggleReaction(ticketId, commentId, emoji),
    { invalidates: AFFECTS.comments },
  );
}
