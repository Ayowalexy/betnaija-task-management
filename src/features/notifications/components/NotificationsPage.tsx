import { cn } from '@/lib/cn';
import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import {
  Bell, Inbox, AlertTriangle, CheckCircle2, MessageSquare,
  CreditCard, TrendingUp, ArrowRightLeft, XCircle, ClipboardList,
} from 'lucide-react';
import type { Notification, NotificationType } from '../../../types/index.js';
import { useAuthStore } from '../../../store/authStore.js';
import { useMyNotifications, useNotificationStore } from '../../../store/notificationStore.js';
import { useToast } from '../../../hooks/useToast.js';
import { Button, Pagination, Tabs } from '../../../components/ui/index.js';
import { PageWrapper } from '../../../components/layout/PageWrapper.js';

type FilterTab = 'all' | 'unread' | 'tickets' | 'sla';
const FILTER_TABS: FilterTab[] = ['all', 'unread', 'tickets', 'sla'];
const PAGE_SIZE = 10;

const TICKET_TYPES: NotificationType[] = [
  'ticket_assigned', 'ticket_accepted', 'ticket_rejected', 'new_ticket',
  'ticket_resolved', 'ticket_escalated', 'ticket_priority_changed', 'ticket_transferred',
];

interface IconConfig {
  icon: ReactElement;
  bg: string;
  color: string;
}

function getIconConfig(type: NotificationType): IconConfig {
  switch (type) {
    case 'ticket_assigned':    return { icon: <Inbox size={18} />,         bg: '#dde4fd', color: '#4f6ef7' };
    case 'new_ticket':         return { icon: <Inbox size={18} />,         bg: '#dde4fd', color: '#4f6ef7' };
    case 'ticket_priority_changed': return { icon: <TrendingUp size={18} />, bg: '#fef3c7', color: '#d97706' };
    case 'sla_warning':        return { icon: <AlertTriangle size={18} />,  bg: '#fef3c7', color: '#d97706' };
    case 'ticket_resolved':    return { icon: <CheckCircle2 size={18} />,   bg: '#d1fae5', color: '#059669' };
    case 'ticket_accepted':    return { icon: <CheckCircle2 size={18} />,   bg: '#d1fae5', color: '#059669' };
    case 'ticket_rejected':    return { icon: <XCircle size={18} />,        bg: '#fee2e2', color: '#dc2626' };
    case 'new_comment':        return { icon: <MessageSquare size={18} />,  bg: '#ede9fe', color: '#7c3aed' };
    case 'payment_initiated':  return { icon: <CreditCard size={18} />,     bg: '#ccfbf1', color: '#0f766e' };
    case 'ticket_escalated':   return { icon: <TrendingUp size={18} />,     bg: '#fee2e2', color: '#dc2626' };
    case 'ticket_transferred': return { icon: <ArrowRightLeft size={18} />, bg: '#e0e7ff', color: '#4338ca' };
    case 'utility_request_submitted': return { icon: <ClipboardList size={18} />, bg: '#dde4fd', color: '#4f6ef7' };
    case 'utility_request_approved':  return { icon: <CheckCircle2 size={18} />,  bg: '#d1fae5', color: '#059669' };
    case 'utility_request_completed': return { icon: <CheckCircle2 size={18} />,  bg: '#d1fae5', color: '#059669' };
    case 'utility_request_rejected':  return { icon: <XCircle size={18} />,       bg: '#fee2e2', color: '#dc2626' };
    default:                   return { icon: <Bell size={18} />,           bg: '#f1f3f8', color: '#6b7280' };
  }
}

function matchesTab(n: Notification, tab: FilterTab): boolean {
  if (tab === 'all') return true;
  if (tab === 'unread') return !n.isRead;
  if (tab === 'tickets') return TICKET_TYPES.includes(n.type);
  if (tab === 'sla') return n.type === 'sla_warning';
  return true;
}

export function NotificationsPage(): ReactElement {
  const currentUser = useAuthStore((s) => s.currentUser);
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const activeTab: FilterTab = rawTab && FILTER_TABS.includes(rawTab as FilterTab) ? (rawTab as FilterTab) : 'all';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  // Shared with the sidebar/top-bar badges and the dropdown, so marking read updates them all at once.
  const { notifications, unreadCount } = useMyNotifications();
  const markRead = useNotificationStore((s) => s.markRead);
  const markAllRead = useNotificationStore((s) => s.markAllRead);

  function handleMarkAll(): void {
    if (!currentUser) return;
    markAllRead(currentUser.id);
    toast({ type: 'success', message: 'All notifications marked as read' });
  }

  function handleClick(notif: Notification): void {
    markRead(notif.id);
    if (notif.ticketId) navigate(`/tickets/${notif.ticketId}`);
    else if (notif.utilityRequestId) navigate(`/utility-requests/${notif.utilityRequestId}`);
  }

  function update(next: { tab?: FilterTab; page?: number }): void {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      if (next.tab) params.set('tab', next.tab);
      params.set('page', String(next.page ?? 1));
      return params;
    });
  }

  const filtered = useMemo(() => notifications.filter((n) => matchesTab(n, activeTab)), [notifications, activeTab]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const tabs = [
    { id: 'all', label: 'All', count: notifications.length },
    { id: 'unread', label: 'Unread', count: unreadCount },
    { id: 'tickets', label: 'Tickets' },
    { id: 'sla', label: 'SLA Alerts' },
  ];

  return (
    <PageWrapper
      title="Notifications"
      subtitle="Stay updated on tickets, SLA alerts, and team activity"
      actions={
        <Button variant="outline" size="sm" onClick={handleMarkAll} disabled={unreadCount === 0}>
          Mark all as read
        </Button>
      }
    >
      <div className="flex items-center justify-between gap-4 flex-wrap mb-5">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={(id) => update({ tab: id as FilterTab })} variant="pill" />
        {unreadCount > 0 && (
          <span className="text-xs font-semibold text-primary bg-primary-subtle py-1 px-2 rounded-full whitespace-nowrap">{unreadCount} unread</span>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 gap-3">
          <div className="text-success animate-badge-pop"><CheckCircle2 size={40} strokeWidth={1.5} /></div>
          <p className="text-lg font-semibold text-text-primary m-0">You&apos;re all caught up!</p>
          <p className="text-sm text-text-tertiary m-0">No notifications here.</p>
        </div>
      ) : (
        <>
        <div className="flex flex-col gap-2">
          {pageItems.map((n) => {
            const cfg = getIconConfig(n.type);
            return (
              <button
                key={n.id}
                className={cn('flex items-start gap-4 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg border-l-3 border-l-transparent cursor-pointer text-left w-full transition-[box-shadow,transform,border-color,translate,scale,rotate] duration-150 ease-ui hover:shadow-(--shadow-md) hover:-translate-y-px', !n.isRead && 'border-l-primary bg-primary-subtle hover:shadow-(--shadow-md)')}
                onClick={() => handleClick(n)}
              >
                <span
                  className="flex items-center justify-center w-11 h-11 rounded-full shrink-0 mt-px"
                  style={{ background: cfg.bg, color: cfg.color }}
                  aria-hidden="true"
                >
                  {cfg.icon}
                </span>

                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-text-primary leading-snug mb-1">{n.title}</p>
                  <p className="text-sm text-text-secondary m-0 leading-normal overflow-hidden line-clamp-2">{n.message}</p>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className="text-xs text-text-tertiary whitespace-nowrap">
                    {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </span>
                  {!n.isRead && <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-label="Unread" />}
                </div>
              </button>
            );
          })}
        </div>
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={(p) => update({ page: p })}
          label="Notifications pagination"
        />
        </>
      )}
    </PageWrapper>
  );
}
