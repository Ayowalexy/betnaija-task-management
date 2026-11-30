export type TicketAction = 'accept' | 'resolve' | 'escalate' | 'close';

interface ActionCopy {
  title: string;
  description: string;
  confirm: string;
  success: string;
  failure: string;
  danger: boolean;
  /** When set, the confirmation offers an optional note with this placeholder. */
  noteLabel?: string;
}

export const TICKET_ACTION_COPY: Record<TicketAction, ActionCopy> = {
  accept: {
    title: 'Accept this ticket?',
    description: 'It will be assigned to you and its SLA clock becomes your responsibility.',
    confirm: 'Accept ticket',
    success: 'Ticket accepted and assigned to you.',
    failure: 'Failed to accept ticket.',
    danger: false,
  },
  resolve: {
    title: 'Mark as resolved?',
    description: 'The requestor will be notified that their issue is resolved. A department head can still close or reopen it.',
    confirm: 'Mark resolved',
    success: 'Ticket marked as resolved.',
    failure: 'Failed to resolve ticket.',
    danger: false,
    noteLabel: 'Resolution note (optional) — what was done?',
  },
  escalate: {
    title: 'Escalate this ticket?',
    description: 'Escalation flags the ticket as urgent and notifies leadership. Use it when the ticket is blocked or at risk of breaching its SLA.',
    confirm: 'Escalate',
    success: 'Ticket escalated.',
    failure: 'Failed to escalate ticket.',
    danger: true,
    noteLabel: 'Reason for escalating (optional)',
  },
  close: {
    title: 'Close this ticket?',
    description: 'Closing is final — the ticket leaves the active queue and no further work is expected on it.',
    confirm: 'Close ticket',
    success: 'Ticket closed.',
    failure: 'Failed to close ticket.',
    danger: true,
  },
};
