import type { AuditLogEntry } from '@/services/audit';

const ENTITY_LABELS: Record<string, string> = {
  ticket: 'Ticket',
  user: 'User',
  department: 'Department',
  utility: 'Utility',
  utility_request: 'Utility request',
  shift: 'Roster shift',
  payment: 'Payment',
  settings: 'Settings',
  profile: 'Profile',
  file: 'File',
  report: 'Report',
  auth: 'Sign-in',
  notification: 'Notification',
  chat: 'Chat',
};

/** Hand-written phrasing for the common actions; anything else is humanised from its key. */
const ACTION_LABELS: Record<string, string> = {
  'auth/login': 'Signed in',
  'auth/forgot_password': 'Requested password reset',
  'auth/reset_password': 'Reset password with code',
  'auth/set_password': 'Set password',
  'ticket/create': 'Created ticket',
  'ticket/update': 'Edited ticket',
  'ticket/assign': 'Assigned ticket',
  'ticket/reject': 'Rejected ticket',
  'ticket/transfer': 'Transferred ticket',
  'ticket/escalate': 'Escalated ticket',
  'ticket/resolve': 'Resolved ticket',
  'ticket/close': 'Closed ticket',
  'ticket/link.create': 'Linked tickets',
  'ticket/link.delete': 'Unlinked tickets',
  'ticket/comment.create': 'Commented on ticket',
  'ticket/comment.update': 'Edited comment',
  'ticket/comment.delete': 'Deleted comment',
  'user/create': 'Created user',
  'user/update': 'Updated user',
  'user/disable': 'Disabled user',
  'user/enable': 'Enabled user',
  'user/delete': 'Removed user',
  'user/reset_password': 'Reset user password',
  'department/create': 'Created department',
  'department/update': 'Updated department',
  'department/delete': 'Deleted department',
  'department/member.create': 'Added department member',
  'department/member.delete': 'Removed department member',
  'shift/create': 'Added roster shift',
  'shift/update': 'Changed roster shift',
  'shift/delete': 'Removed roster shift',
  'utility_request/create': 'Requested utility',
  'utility_request/approve': 'Approved utility request',
  'utility_request/reject': 'Rejected utility request',
  'utility_request/complete': 'Completed utility request',
  'utility_request/cancel': 'Cancelled utility request',
  'payment/create': 'Initiated payment',
  'payment/complete': 'Completed payment',
  'payment/fail': 'Marked payment failed',
  'settings/update': 'Changed settings',
  'report/create': 'Saved report',
  'report/update': 'Edited report',
  'report/delete': 'Deleted report',
  'report/share.create': 'Created share link',
  'report/share.delete': 'Revoked share link',
  'report/share.view': 'Shared report viewed',
};

const humanize = (s: string) => s.replace(/[._]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export function entityLabel(entityType: string): string {
  return ENTITY_LABELS[entityType] ?? humanize(entityType);
}

export function actionLabel(entityType: string, action: string): string {
  return ACTION_LABELS[`${entityType}/${action}`] ?? `${humanize(action)} · ${entityLabel(entityType)}`;
}

/** In-app route for the affected record, when there is one. */
export function entityHref(e: Pick<AuditLogEntry, 'entityType' | 'entityId'>): string | null {
  if (!e.entityId) return null;
  switch (e.entityType) {
    case 'ticket': return `/tickets/${e.entityId}`;
    case 'department': return `/departments/${e.entityId}`;
    case 'utility': return `/utilities/${e.entityId}`;
    case 'utility_request': return `/utility-requests/${e.entityId}`;
    case 'report': return `/reports/${e.entityId}`;
    default: return null;
  }
}
