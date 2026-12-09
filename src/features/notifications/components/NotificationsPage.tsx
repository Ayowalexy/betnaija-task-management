import { cn } from '@/lib/cn';
import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import {
  Bell, Inbox, AlertTriangle, CheckCircle2, MessageSquare,
  CreditCard, TrendingUp, ArrowRightLeft, XCircle, ClipboardList,
} from 'lucide-react';
import type { Notification, NotificationType } from '@/types/index';
import { useNotificationList } from '@/queries/notifications';
import { useMarkNotificationsRead } from '../hooks/useMarkNotificationsRead';
import { useToast } from '@/hooks/useToast';
import { Button, Pagination, Tabs } from '@/components/ui/index';
import { PageWrapper } from '@/components/layout/PageWrapper';

type FilterTab = 'all' | 'unread' | 'tickets' | 'sla';
const FILTER_TABS: FilterTab[] = ['all', 'unread', 'tickets', 'sla'];
const PAGE_SIZE = 10;
const ALL_COUNT_PARAMS = { page: 1, limit: 1 };

const TICKET_TYPES: NotificationType[] = [
  'ticket_assigned', 'ticket_accepted', 'ticket_rejected', 'new_ticket',
  'ticket_resolved', 'ticket_escalated', 'ticket_priority_changed', 'ticket_transferred',
];

/** Server-side filter for each tab. */
function tabQuery(tab: FilterTab): { type?: string; isRead?: boolean } {
  if (tab === 'unread') return { isRead: false };
  if (tab === 'tickets') return { type: TICKET_TYPES.join(',') };
  if (tab === 'sla') return { type: 'sla_warning' };
  return {};
}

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

export function NotificationsPage(): ReactElement {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const activeTab: FilterTab = rawTab && FILTER_TABS.includes(rawTab as FilterTab) ? (rawTab as FilterTab) : 'all';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);

  const params = useMemo(() => ({ ...tabQuery(activeTab), page, limit: PAGE_SIZE }), [activeTab, page]);
  const { data, isPending, isFetching, isError, error, refetch } = useNotificationList(params);
  // The unfiltered total for the "All" tab's count (one cheap request, shared across tabs).
  const allQuery = useNotificationList(ALL_COUNT_PARAMS);
  const { markRead, markAllRead, isMarkingAll } = useMarkNotificationsRead();

  const notifications = data?.data ?? [];
  const total = data?.total ?? 0;
  const unreadCount = data?.unreadCount ?? allQuery.data?.unreadCount ?? 0;
  const allCount = activeTab === 'all' && data ? data.total : (allQuery.data?.total ?? 0);

  function update(next: { tab?: FilterTab; page?: number }): void {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      if (next.tab) params.set('tab', next.tab);
      params.set('page', String(next.page ?? 1));
      return params;
    });
  }

  async function handleMarkAll(): Promise<void> {
    try {
      await markAllRead();
      toast({ type: 'success', message: 'All notifications marked as read' });
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error && err.message ? err.message : 'Failed to mark all as read' });
    }
  }

  function handleClick(notif: Notification): void {
    // Best-effort: the badge updates at once; a failure rolls the cache back.
    markRead(notif).catch(() => {});
    if (notif.ticketId) navigate(`/tickets/${notif.ticketId}`);
    else if (notif.utilityRequestId) navigate(`/utility-requests/${notif.utilityRequestId}`);
  }

  const tabs = [
    { id: 'all', label: 'All', count: allCount },
    { id: 'unread', label: 'Unread', count: unreadCount },
    { id: 'tickets', label: 'Tickets' },
    { id: 'sla', label: 'SLA Alerts' },
  ];
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <PageWrapper
      title="Notifications"
      subtitle="Stay updated on tickets, SLA alerts, and team activity"
      actions={
        <Button variant="outline" size="sm" onClick={() => void handleMarkAll()} loading={isMarkingAll} disabled={unreadCount === 0}>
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

      {isPending ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 gap-3">
          <p className="text-sm text-text-tertiary m-0">Loading notifications…</p>
        </div>
      ) : isError && !data ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 gap-3">
          <p className="text-sm text-text-secondary m-0">{error.message || 'Failed to load notifications'}</p>
          <Button variant="secondary" size="sm" onClick={() => void refetch()}>Try again</Button>
        </div>
      ) : notifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-4 gap-3">
          <div className="text-success animate-badge-pop"><CheckCircle2 size={40} strokeWidth={1.5} /></div>
          <p className="text-lg font-semibold text-text-primary m-0">You&apos;re all caught up!</p>
          <p className="text-sm text-text-tertiary m-0">No notifications here.</p>
        </div>
      ) : (
        <>
          <div className={cn('flex flex-col gap-2 transition-opacity', isFetching && 'opacity-60')}>
            {notifications.map((n) => {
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
            page={Math.min(page, totalPages)}
            totalPages={totalPages}
            totalItems={total}
            pageSize={PAGE_SIZE}
            onPageChange={(p) => update({ page: p })}
            label="Notifications pagination"
          />
        </>
      )}
    </PageWrapper>
  );
}
