import { cn } from '@/lib/cn';
import { Bell, CheckCircle, XCircle, Ticket, AlertTriangle, MessageSquare, CreditCard, ArrowRight, ClipboardList, TrendingUp } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import type { Notification, NotificationType } from '../../../types/index';

/** Icon colours per notification type. */
const ICON_TONES: Partial<Record<NotificationType, string>> = {
  ticket_assigned: 'bg-info-bg text-info',
  sla_warning: 'bg-warning-bg text-warning',
  ticket_resolved: 'bg-success-bg text-success',
  new_comment: 'bg-primary-subtle text-primary',
  payment_initiated: 'bg-success-bg text-success',
  ticket_escalated: 'bg-error-bg text-error',
  ticket_priority_changed: 'bg-warning-bg text-warning',
  ticket_transferred: 'bg-bg-muted text-text-secondary',
  ticket_accepted: 'bg-success-bg text-success',
  ticket_rejected: 'bg-error-bg text-error',
  new_ticket: 'bg-info-bg text-info',
  utility_request_submitted: 'bg-info-bg text-info',
  utility_request_approved: 'bg-success-bg text-success',
  utility_request_rejected: 'bg-error-bg text-error',
  utility_request_completed: 'bg-success-bg text-success',
};

interface NotificationItemProps {
  notification: Notification;
  onClick: () => void;
}

function NotifIcon({ type }: { type: Notification['type'] }) {
  const icons: Record<Notification['type'], React.ReactNode> = {
    ticket_assigned: <Bell size={16} />,
    sla_warning: <AlertTriangle size={16} />,
    ticket_resolved: <CheckCircle size={16} />,
    new_comment: <MessageSquare size={16} />,
    payment_initiated: <CreditCard size={16} />,
    ticket_escalated: <AlertTriangle size={16} />,
    ticket_priority_changed: <TrendingUp size={16} />,
    ticket_transferred: <ArrowRight size={16} />,
    ticket_accepted: <CheckCircle size={16} />,
    ticket_rejected: <XCircle size={16} />,
    new_ticket: <Ticket size={16} />,
    utility_request_submitted: <ClipboardList size={16} />,
    utility_request_approved: <CheckCircle size={16} />,
    utility_request_rejected: <XCircle size={16} />,
    utility_request_completed: <CheckCircle size={16} />,
  };
  return <>{icons[type]}</>;
}

export function NotificationItem({ notification, onClick }: NotificationItemProps) {
  const timeAgo = formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true });

  return (
    <div
      className={cn('flex items-start gap-3 py-3 px-4 cursor-pointer transition-colors duration-100 ease-ui border-b border-b-border-subtle hover:bg-bg-subtle', !notification.isRead && 'bg-primary-subtle hover:bg-primary-100')}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
    >
      <div className={cn('w-9 h-9 rounded-full flex items-center justify-center shrink-0', ICON_TONES[notification.type])}>
        <NotifIcon type={notification.type} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-text-primary whitespace-nowrap overflow-hidden text-ellipsis mb-0.5">{notification.title}</p>
        <p className="text-xs text-text-secondary leading-normal overflow-hidden mb-1 line-clamp-2">{notification.message}</p>
        <span className="text-[11px] text-text-tertiary">{timeAgo}</span>
      </div>
      {!notification.isRead && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" aria-label="Unread" />}
    </div>
  );
}
