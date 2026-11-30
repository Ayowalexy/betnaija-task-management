/** MOCK ticket helpers used by the ticket-linking UI. */
import { useTicketStore } from '@/store/ticketStore';
import { useAuthStore } from '@/store/authStore';
import { recordAudit } from '@/store/auditStore';
import type { Ticket } from '@/types/index';
import { mockDelay, paginate } from './common';
import type { PaginatedResponse } from './common';

const tickets = () => useTicketStore.getState().tickets;

/** Mirrors the backend's visibility rules: admins see all, everyone else their department's or their own. */
function visible(t: Ticket): boolean {
  const u = useAuthStore.getState().currentUser;
  if (!u) return false;
  if (u.role === 'root_admin') return true;
  return t.departmentId === u.departmentId || t.requestorId === u.id || t.assigneeId === u.id;
}

export const ticketsApi = {
  list: (params: { search?: string; limit?: number }): Promise<PaginatedResponse<Ticket>> => {
    const q = params.search?.toLowerCase().trim();
    const rows = tickets().filter((t) => visible(t) && (!q || t.title.toLowerCase().includes(q) || t.id.toLowerCase().includes(q)));
    return mockDelay(paginate(rows, 1, params.limit ?? 25), 120);
  },

  /** Links are stored on both tickets. */
  link: async (id: string, otherId: string): Promise<void> => {
    if (id === otherId) throw new Error('A ticket cannot be linked to itself.');
    const { updateTicket } = useTicketStore.getState();
    const a = tickets().find((t) => t.id === id);
    const b = tickets().find((t) => t.id === otherId);
    if (!a || !b || !visible(b)) throw new Error('Ticket not found');
    if (!a.linkedTicketIds.includes(otherId)) updateTicket(id, { linkedTicketIds: [...a.linkedTicketIds, otherId] });
    if (!b.linkedTicketIds.includes(id)) updateTicket(otherId, { linkedTicketIds: [...b.linkedTicketIds, id] });
    recordAudit({ action: 'link.create', entityType: 'ticket', entityId: id, body: { linkedTicketId: otherId } });
    return mockDelay(undefined);
  },

  unlink: async (id: string, otherId: string): Promise<void> => {
    const { updateTicket } = useTicketStore.getState();
    const a = tickets().find((t) => t.id === id);
    const b = tickets().find((t) => t.id === otherId);
    if (a) updateTicket(id, { linkedTicketIds: a.linkedTicketIds.filter((x) => x !== otherId) });
    if (b) updateTicket(otherId, { linkedTicketIds: b.linkedTicketIds.filter((x) => x !== id) });
    recordAudit({ action: 'link.delete', entityType: 'ticket', entityId: id, body: { linkedTicketId: otherId } });
    return mockDelay(undefined);
  },
};
