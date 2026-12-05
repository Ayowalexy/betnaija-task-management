import type { TicketStatus } from '@/types/index';

/** Allowed status moves — mirrors STATUS_TRANSITIONS in the backend's tickets.service.ts. */
export const STATUS_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  open: ['in_progress', 'pending', 'transferred', 'closed'],
  in_progress: ['pending', 'resolved', 'escalated', 'transferred'],
  pending: ['in_progress', 'closed'],
  transferred: ['in_progress', 'open'],
  escalated: ['in_progress', 'closed'],
  resolved: ['closed'],
  defaulted: ['in_progress', 'closed'],
  closed: [],
  rejected: [],
};
