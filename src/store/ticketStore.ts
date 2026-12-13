import { create } from 'zustand';
import type { Ticket, Comment, TicketFilters, TicketPriority, TicketStatus, TransferEntry } from '../types/index.js';
import { TICKETS } from '../mocks/tickets.js';
import { getDeptById } from '../mocks/departments.js';
import { getUserById } from '../mocks/users.js';

const userName = (id: string) => getUserById(id)?.name ?? 'a user';

function activityEntry(ticketId: string, authorId: string, text: string): Comment {
  return {
    id: `c-act-${ticketId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ticketId,
    authorId,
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
}

const PRIORITY_RANK: Record<TicketPriority, number> = { low: 0, medium: 1, high: 2, critical: 3 };
/** Statuses where the work is over, so priority no longer matters. */
const PRIORITY_LOCKED: TicketStatus[] = ['resolved', 'closed', 'rejected'];

const DEFAULT_FILTERS: TicketFilters = {
  departmentIds: [],
  statuses: [],
  priorities: [],
  assigneeId: null,
  dateFrom: null,
  dateTo: null,
  slaBreachedFrom: null,
  slaBreachedTo: null,
  search: '',
};

interface TicketStore {
  tickets: Ticket[];
  filters: TicketFilters;
  selectedTicketId: string | null;
  setFilters: (filters: Partial<TicketFilters>) => void;
  resetFilters: () => void;
  updateTicket: (id: string, updates: Partial<Ticket>) => void;
  addTicket: (ticket: Ticket) => void;
  addComment: (ticketId: string, comment: Comment) => void;
  transferTicket: (ticketId: string, toDeptId: string, note: string, byUserId: string) => void;
  selectTicket: (id: string | null) => void;
  /** Adds an activity entry (status change, note, …) to the ticket's thread. */
  logActivity: (ticketId: string, actorId: string, text: string) => void;
  /** Mirrors POST /tickets/:id/reject: status 'rejected', the reason kept on the ticket. */
  rejectTicket: (ticketId: string, note: string, actorId: string) => void;
  updateComment: (ticketId: string, commentId: string, content: string) => void;
  deleteComment: (ticketId: string, commentId: string) => void;
  /** Adds the user's reaction, or removes it if they already reacted with that emoji. */
  toggleReaction: (ticketId: string, commentId: string, emoji: string, userId: string) => void;
  /**
   * Mirrors PATCH /tickets/:id/priority (permission is checked by the caller): a custom
   * request's first priority can be any level, after that it can only go up. Returns an
   * error message, or null when the change was made.
   */
  setPriority: (ticketId: string, priority: TicketPriority, actorId: string) => string | null;
}

export const useTicketStore = create<TicketStore>((set, get) => ({
  tickets: TICKETS,
  filters: { ...DEFAULT_FILTERS },
  selectedTicketId: null,

  setFilters: (filters: Partial<TicketFilters>) => {
    set((state) => ({
      filters: { ...state.filters, ...filters },
    }));
  },

  resetFilters: () => {
    set({ filters: { ...DEFAULT_FILTERS } });
  },

  updateTicket: (id: string, updates: Partial<Ticket>) => {
    set((state) => ({
      tickets: state.tickets.map((t) =>
        t.id === id
          ? { ...t, ...updates, updatedAt: new Date().toISOString() }
          : t
      ),
    }));
  },

  addTicket: (ticket: Ticket) => {
    set((state) => ({ tickets: [ticket, ...state.tickets] }));
  },

  addComment: (ticketId: string, comment: Comment) => {
    set((state) => ({
      tickets: state.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              comments: [...t.comments, comment],
              updatedAt: new Date().toISOString(),
            }
          : t
      ),
    }));
  },

  transferTicket: (ticketId: string, toDeptId: string, note: string, byUserId: string) => {
    const now = new Date().toISOString();

    set((state) => {
      const ticket = state.tickets.find((t) => t.id === ticketId);
      if (!ticket) return state;

      const fromDeptId = ticket.departmentId;

      const transferEntry: TransferEntry = {
        id: `tr-${ticketId}-${Date.now()}`,
        fromDeptId,
        toDeptId,
        byUserId,
        note,
        timestamp: now,
      };

      const toName = getDeptById(toDeptId)?.name ?? toDeptId;
      const activityComment = activityEntry(
        ticketId,
        byUserId,
        `Ticket transferred to ${toName} by ${userName(byUserId)}.${note.trim() ? ` Note: ${note.trim()}` : ''}`,
      );

      return {
        tickets: state.tickets.map((t) =>
          t.id === ticketId
            ? {
                ...t,
                status: 'transferred' as const,
                departmentId: toDeptId,
                assigneeId: null,
                updatedAt: now,
                transferHistory: [...t.transferHistory, transferEntry],
                comments: [...t.comments, activityComment],
              }
            : t
        ),
      };
    });
  },

  selectTicket: (id: string | null) => {
    set({ selectedTicketId: id });
  },

  logActivity: (ticketId, actorId, text) => {
    set((state) => ({
      tickets: state.tickets.map((t) =>
        t.id === ticketId
          ? { ...t, comments: [...t.comments, activityEntry(ticketId, actorId, text)], updatedAt: new Date().toISOString() }
          : t
      ),
    }));
  },

  rejectTicket: (ticketId, note, actorId) => {
    const text = `Ticket rejected by ${userName(actorId)}${note ? `: ${note}` : ''}`;
    set((state) => ({
      tickets: state.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              status: 'rejected' as const,
              rejectionNote: note,
              updatedAt: new Date().toISOString(),
              comments: [...t.comments, activityEntry(ticketId, actorId, text)],
            }
          : t
      ),
    }));
  },

  updateComment: (ticketId, commentId, content) => {
    const now = new Date().toISOString();
    set((state) => ({
      tickets: state.tickets.map((t) =>
        t.id === ticketId
          ? { ...t, comments: t.comments.map((c) => (c.id === commentId ? { ...c, content, isEdited: true, updatedAt: now } : c)) }
          : t
      ),
    }));
  },

  deleteComment: (ticketId, commentId) => {
    set((state) => ({
      tickets: state.tickets.map((t) =>
        t.id === ticketId ? { ...t, comments: t.comments.filter((c) => c.id !== commentId) } : t
      ),
    }));
  },

  setPriority: (ticketId, priority, actorId) => {
    const ticket = get().tickets.find((t) => t.id === ticketId);
    if (!ticket) return 'Ticket not found.';
    if (PRIORITY_LOCKED.includes(ticket.status)) return `A ${ticket.status} ticket's priority can't be changed.`;
    const first = ticket.priorityConfirmed === false;
    if (!first && priority === ticket.priority) return `The priority is already ${priority}.`;
    if (!first && PRIORITY_RANK[priority] < PRIORITY_RANK[ticket.priority]) return `Priority can only be raised. It is ${ticket.priority} now.`;
    const text = first
      ? `Priority set to ${priority} by ${userName(actorId)}.`
      : `Priority raised from ${ticket.priority} to ${priority} by ${userName(actorId)}.`;
    set((state) => ({
      tickets: state.tickets.map((t) =>
        t.id === ticketId
          ? { ...t, priority, priorityConfirmed: true, updatedAt: new Date().toISOString(), comments: [...t.comments, activityEntry(ticketId, actorId, text)] }
          : t
      ),
    }));
    return null;
  },

  toggleReaction: (ticketId, commentId, emoji, userId) => {
    set((state) => ({
      tickets: state.tickets.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          comments: t.comments.map((c) => {
            if (c.id !== commentId) return c;
            const existing = c.reactions.find((r) => r.emoji === emoji);
            const reactions = existing
              ? c.reactions
                  .map((r) =>
                    r.emoji === emoji
                      ? { ...r, userIds: r.userIds.includes(userId) ? r.userIds.filter((id) => id !== userId) : [...r.userIds, userId] }
                      : r
                  )
                  .filter((r) => r.userIds.length > 0)
              : [...c.reactions, { emoji, userIds: [userId] }];
            return { ...c, reactions };
          }),
        };
      }),
    }));
  },
}));
