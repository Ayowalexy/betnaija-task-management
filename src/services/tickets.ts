/** MOCK ticket helpers used by the ticket-linking UI. */
import { useTicketStore } from '@/store/ticketStore';
import { useAuthStore } from '@/store/authStore';
import { recordAudit } from '@/store/auditStore';
import { getDeptById } from '@/mocks/departments';
import { getUserById } from '@/mocks/users';
import type { Ticket, TicketPriority, TicketStatus, User } from '@/types/index';
import { mockDelay, paginate } from './common';
import type { PaginatedResponse } from './common';

const tickets = () => useTicketStore.getState().tickets;

/** Mirrors the backend's visibility rules: admins see all, everyone else their department's or their own. */
export function canSeeTicket(t: Ticket, u: User | null): boolean {
  if (!u) return false;
  if (u.role === 'root_admin') return true;
  return (!!u.departmentId && t.departmentId === u.departmentId) || t.requestorId === u.id || t.assigneeId === u.id;
}

function visible(t: Ticket): boolean {
  return canSeeTicket(t, useAuthStore.getState().currentUser);
}

/** Statuses with no SLA clock left to watch. */
export const TERMINAL_STATUSES: TicketStatus[] = ['resolved', 'closed', 'rejected'];

/** SLA resolution deadline: the request type's SLA when it has one, else the department's. */
export function slaDeadline(t: Ticket): number | null {
  const dept = getDeptById(t.departmentId);
  if (!dept) return null;
  const rt = t.requestType ? dept.requestTypes.find((r) => r.id === t.requestType?.id) : undefined;
  return new Date(t.createdAt).getTime() + (rt?.sla.resolutionTimeMs ?? dept.sla.resolutionTimeMs);
}

/** Still open and past its SLA deadline (what the API counts as "currently breached"). */
export function isBreached(t: Ticket, now = Date.now()): boolean {
  if (TERMINAL_STATUSES.includes(t.status)) return false;
  const d = slaDeadline(t);
  return d !== null && d < now;
}

export type TicketSortKey = 'createdAt' | 'updatedAt' | 'priority' | 'status' | 'title';

export interface TicketQuery {
  page?: number;
  limit?: number;
  search?: string;
  departmentIds?: string[];
  statuses?: TicketStatus[];
  priorities?: TicketPriority[];
  assigneeId?: string;
  requestorId?: string;
  /** ISO bounds on createdAt. */
  dateFrom?: string;
  dateTo?: string;
  /** ISO bounds on the SLA resolution deadline. */
  slaBreachedFrom?: string;
  slaBreachedTo?: string;
  sortBy?: TicketSortKey;
  sortOrder?: 'asc' | 'desc';
}

// Enum order, as the database sorts them.
const PRIORITY_ORDER: TicketPriority[] = ['low', 'medium', 'high', 'critical'];
const STATUS_ORDER: TicketStatus[] = ['open', 'in_progress', 'pending', 'transferred', 'defaulted', 'escalated', 'resolved', 'closed', 'rejected'];

/**
 * The mock counterpart of GET /tickets: visibility, filters, sort (with an id tie-breaker) and
 * paging, with an exact `total`. Pure, so screens can derive it from the live ticket store.
 */
export function queryTickets(all: Ticket[], user: User | null, q: TicketQuery = {}) {
  const search = q.search?.toLowerCase().trim();
  const ms = (iso?: string) => (iso ? new Date(iso).getTime() : null);
  const from = ms(q.dateFrom), to = ms(q.dateTo), slaFrom = ms(q.slaBreachedFrom), slaTo = ms(q.slaBreachedTo);
  const rows = all.filter((t) => {
    if (!canSeeTicket(t, user)) return false;
    if (q.departmentIds?.length && !q.departmentIds.includes(t.departmentId)) return false;
    if (q.statuses?.length && !q.statuses.includes(t.status)) return false;
    if (q.priorities?.length && !q.priorities.includes(t.priority)) return false;
    if (q.assigneeId && t.assigneeId !== q.assigneeId) return false;
    if (q.requestorId && t.requestorId !== q.requestorId) return false;
    const created = new Date(t.createdAt).getTime();
    if (from !== null && created < from) return false;
    if (to !== null && created > to) return false;
    if (slaFrom !== null || slaTo !== null) {
      const d = slaDeadline(t);
      if (d === null) return false;
      if (slaFrom !== null && d < slaFrom) return false;
      if (slaTo !== null && d > slaTo) return false;
    }
    if (search && !t.title.toLowerCase().includes(search) && !t.id.toLowerCase().includes(search)) return false;
    return true;
  });
  const by = q.sortBy ?? 'createdAt';
  const dir = q.sortOrder === 'asc' ? 1 : -1;
  const key = (t: Ticket): string | number => {
    if (by === 'priority') return PRIORITY_ORDER.indexOf(t.priority);
    if (by === 'status') return STATUS_ORDER.indexOf(t.status);
    if (by === 'title') return t.title.toLowerCase();
    return new Date(by === 'updatedAt' ? t.updatedAt : t.createdAt).getTime();
  };
  rows.sort((a, b) => {
    const ka = key(a), kb = key(b);
    if (ka < kb) return -dir;
    if (ka > kb) return dir;
    return a.id.localeCompare(b.id);
  });
  return paginate(rows, q.page ?? 1, q.limit ?? 25);
}

export interface TicketActivityItem {
  id: string;
  ticketId: string;
  ticketTitle: string;
  content: string;
  isActivityEntry: boolean;
  activityText: string | null;
  authorName: string | null;
  createdAt: string;
}

/** The mock counterpart of GET /tickets/activity: latest comments/activity on visible tickets. */
export function recentTicketActivity(all: Ticket[], user: User | null, limit = 5): TicketActivityItem[] {
  return all
    .filter((t) => canSeeTicket(t, user))
    .flatMap((t) =>
      t.comments.map((c) => ({
        id: c.id,
        ticketId: t.id,
        ticketTitle: t.title,
        content: c.content,
        isActivityEntry: c.isActivityEntry,
        activityText: c.activityText,
        authorName: getUserById(c.authorId)?.name ?? null,
        createdAt: c.createdAt,
      })),
    )
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, Math.min(50, Math.max(1, limit)));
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
