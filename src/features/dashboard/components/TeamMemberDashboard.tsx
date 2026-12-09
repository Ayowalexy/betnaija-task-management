import { cn } from '@/lib/cn';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatDistanceToNow, format, addDays, isToday } from 'date-fns';
import { Ticket, Plus, Calendar, Bell, Inbox, AlertCircle, CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useTickets } from '@/queries/tickets';
import { useShifts } from '@/queries/roster';
import { useNotificationList } from '@/queries/notifications';
import { Badge, getStatusVariant, getPriorityVariant } from '@/components/ui/index';
import { Button } from '@/components/ui/index';
import { Avatar } from '@/components/ui/index';
import { PageWrapper } from '@/components/layout/PageWrapper';
import type { Notification, Ticket as TicketType } from '@/types/index';

const NON_TERMINAL: TicketType['status'][] = ['open', 'in_progress', 'pending', 'transferred', 'escalated', 'defaulted'];

function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function greeting(d: Date): string {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

const PRIORITY_BAR: Record<string, string> = {
  low: 'var(--color-priority-low)',
  medium: 'var(--color-priority-medium)',
  high: 'var(--color-priority-high)',
  critical: 'var(--color-priority-critical)',
};

function notifIcon(type: Notification['type']) {
  if (type === 'ticket_resolved') return <CheckCircle2 size={16} />;
  if (type === 'sla_warning' || type === 'ticket_escalated') return <AlertCircle size={16} />;
  return <Bell size={16} />;
}

function notifIconClass(type: Notification['type']): string {
  if (type === 'ticket_resolved') return 'bg-success-bg text-success';
  if (type === 'sla_warning' || type === 'ticket_escalated') return 'bg-priority-high-bg text-priority-high';
  return 'bg-status-open-bg text-status-open';
}

export function TeamMemberDashboard() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  const [now] = useState(() => new Date());
  const userId = currentUser?.id ?? '';
  const enabled = !!currentUser;
  const openQuery = useTickets({ assigneeId: userId, statuses: NON_TERMINAL, limit: 5 }, { enabled });
  const createdQuery = useTickets({ requestorId: userId, limit: 5 }, { enabled });
  const shiftsQuery = useShifts({ userId, dateFrom: localDate(now), dateTo: localDate(addDays(now, 7)) }, { enabled });
  const notifsQuery = useNotificationList({ limit: 4 });
  const queries = [openQuery, createdQuery, shiftsQuery, notifsQuery];
  const failed = queries.filter((q) => q.isError && !q.data);

  if (!currentUser) return null;
  if (failed.length || queries.some((q) => q.isPending)) {
    return (
      <PageWrapper title="My Dashboard" subtitle="">
        {failed.length ? (
          <div className="flex flex-col items-start gap-3 p-8">
            <p className="m-0 text-sm text-text-secondary">Couldn&apos;t load your dashboard. {failed[0].error?.message}</p>
            <Button variant="secondary" size="sm" onClick={() => failed.forEach((q) => void q.refetch())}>Try again</Button>
          </div>
        ) : (
          <p className="p-8 text-sm text-text-secondary">Loading…</p>
        )}
      </PageWrapper>
    );
  }

  const firstName = currentUser.name.split(' ')[0];
  const myOpenTickets: TicketType[] = openQuery.data?.data ?? [];
  const myOpenTotal = openQuery.data?.total ?? 0;
  const myCreatedTickets: TicketType[] = createdQuery.data?.data ?? [];
  const myCreatedTotal = createdQuery.data?.total ?? 0;
  const upcomingShifts = [...(shiftsQuery.data ?? [])].sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  const recentNotifs: Notification[] = notifsQuery.data?.data ?? [];
  const unreadCount = notifsQuery.data?.unreadCount ?? 0;

  return (
    <PageWrapper title="My Dashboard" subtitle="">
      <div className="flex flex-col gap-6 pb-8">

        {/* ── Welcome banner ── */}
        <div className="flex items-center justify-between gap-6 p-8 bg-[linear-gradient(135deg,_var(--color-primary)_0%,_#2f43c3_100%)] rounded-xl text-white shadow-(--shadow-md) [@media(max-width:600px)]:flex-col [@media(max-width:600px)]:items-start [@media(max-width:600px)]:p-6">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold text-white m-0 leading-tight">{greeting(now)}, {firstName} 👋</h1>
            <p className="text-sm text-[rgba(255,255,255,0.8)] m-0 font-medium">{format(now, 'EEEE, MMMM d, yyyy')}</p>
            <p className="text-sm text-[rgba(255,255,255,0.65)] m-0">Here's your activity overview</p>
          </div>
          <div className="flex items-center gap-4 shrink-0 [@media(max-width:600px)]:flex-row-reverse [@media(max-width:600px)]:justify-end">
            <Avatar
              initials={currentUser.avatarInitials}
              color={currentUser.avatarColor}
              size="lg"
            />
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-xl font-bold text-white leading-none">{format(now, 'HH:mm')}</span>
              <span className="text-xs text-[rgba(255,255,255,0.75)]">{format(now, 'EEE, MMM d')}</span>
            </div>
          </div>
        </div>

        {/* ── Stat mini-cards ── */}
        <div className="grid grid-cols-4 gap-4 [@media(max-width:900px)]:grid-cols-2 [@media(max-width:600px)]:grid-cols-2">
          <div className="flex flex-col items-start gap-2 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className={cn('flex items-center justify-center w-9 h-9 rounded-md shrink-0', 'bg-status-open-bg text-status-open')}><Ticket size={18} /></div>
            <span className="text-xl font-bold text-text-primary leading-none">{myOpenTotal}</span>
            <span className="text-xs text-text-tertiary font-medium">Open Tickets</span>
          </div>
          <div className="flex flex-col items-start gap-2 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className={cn('flex items-center justify-center w-9 h-9 rounded-md shrink-0', 'bg-status-transferred-bg text-status-transferred')}><Plus size={18} /></div>
            <span className="text-xl font-bold text-text-primary leading-none">{myCreatedTotal}</span>
            <span className="text-xs text-text-tertiary font-medium">Tickets Created</span>
          </div>
          <div className="flex flex-col items-start gap-2 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className={cn('flex items-center justify-center w-9 h-9 rounded-md shrink-0', 'bg-success-bg text-success')}><Calendar size={18} /></div>
            <span className="text-xl font-bold text-text-primary leading-none">{upcomingShifts.length}</span>
            <span className="text-xs text-text-tertiary font-medium">Upcoming Shifts</span>
          </div>
          <div className="flex flex-col items-start gap-2 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className={cn('flex items-center justify-center w-9 h-9 rounded-md shrink-0', 'bg-priority-high-bg text-priority-high')}><Bell size={18} /></div>
            <span className="text-xl font-bold text-text-primary leading-none">{unreadCount}</span>
            <span className="text-xs text-text-tertiary font-medium">Unread Notifs</span>
          </div>
        </div>

        {/* ── Main 2-col grid ── */}
        <div className="grid grid-cols-[1fr_1fr] gap-6 items-start [@media(max-width:900px)]:grid-cols-[1fr]">

          {/* Left column */}
          <div className="flex flex-col gap-5">

            {/* My Open Tickets */}
            <div className="bg-bg-elevated border border-border-default rounded-lg p-5 shadow-(--shadow-sm)">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-semibold text-text-primary">My Open Tickets</span>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center min-w-5 h-5 py-0 px-1 bg-bg-muted rounded-full text-xs font-semibold text-text-secondary">{myOpenTotal}</span>
                  <Link to="/tickets" className="inline-flex items-center gap-[3px] text-xs text-primary no-underline font-medium whitespace-nowrap hover:underline">View all <ArrowRight size={12} /></Link>
                </div>
              </div>
              {myOpenTickets.length === 0 ? (
                <div className="flex flex-col items-center gap-3 text-text-tertiary text-sm text-center pt-8 pb-4">
                  <Inbox size={32} className="text-border-strong" />
                  <p>No open tickets. Great work! 🎉</p>
                </div>
              ) : (
                <div className="flex flex-col gap-0">
                  {myOpenTickets.slice(0, 5).map((t) => (
                    <Link key={t.id} to={`/tickets/${t.id}`} className="flex items-center gap-3 py-3 px-2 border-b border-b-border-subtle no-underline rounded-md transition-colors duration-100 ease-ui last:border-b-0 hover:bg-bg-subtle">
                      <span className="w-1 min-h-9 rounded-full shrink-0 self-stretch" style={{ background: PRIORITY_BAR[t.priority] }} />
                      <span className="flex-1 min-w-0 text-sm font-medium text-text-primary overflow-hidden text-ellipsis whitespace-nowrap">{t.title}</span>
                      <Badge variant={getStatusVariant(t.status)} size="sm">
                        {t.status.replace('_', ' ')}
                      </Badge>
                      <span className="text-xs text-text-tertiary whitespace-nowrap shrink-0">
                        {formatDistanceToNow(new Date(t.createdAt), { addSuffix: true })}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Tickets I Created */}
            <div className="bg-bg-elevated border border-border-default rounded-lg p-5 shadow-(--shadow-sm)">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-semibold text-text-primary">Tickets I Created</span>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center justify-center min-w-5 h-5 py-0 px-1 bg-bg-muted rounded-full text-xs font-semibold text-text-secondary">{myCreatedTotal}</span>
                  <Link to="/tickets" className="inline-flex items-center gap-[3px] text-xs text-primary no-underline font-medium whitespace-nowrap hover:underline">View all <ArrowRight size={12} /></Link>
                </div>
              </div>
              {myCreatedTickets.length === 0 ? (
                <div className="flex flex-col items-center gap-3 text-text-tertiary text-sm text-center pt-8 pb-4">
                  <Inbox size={32} className="text-border-strong" />
                  <p>You haven't created any tickets yet.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-0">
                  {myCreatedTickets.slice(0, 5).map((t) => (
                    <Link key={t.id} to={`/tickets/${t.id}`} className="flex items-center gap-3 py-3 px-2 border-b border-b-border-subtle no-underline rounded-md transition-colors duration-100 ease-ui last:border-b-0 hover:bg-bg-subtle">
                      <span className="w-1 min-h-9 rounded-full shrink-0 self-stretch" style={{ background: PRIORITY_BAR[t.priority] }} />
                      <span className="flex-1 min-w-0 text-sm font-medium text-text-primary overflow-hidden text-ellipsis whitespace-nowrap">{t.title}</span>
                      <Badge variant={t.priorityConfirmed === false ? 'default' : getPriorityVariant(t.priority)} size="sm">
                        {t.priorityConfirmed === false ? 'awaiting priority' : t.priority}
                      </Badge>
                      <span className="text-xs text-text-tertiary whitespace-nowrap shrink-0">{format(new Date(t.createdAt), 'MMM d')}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

          </div>

          {/* Right column */}
          <div className="flex flex-col gap-5">

            {/* Upcoming Shifts */}
            <div className="bg-bg-elevated border border-border-default rounded-lg p-5 shadow-(--shadow-sm)">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-semibold text-text-primary">Upcoming Shifts</span>
                <Link to="/roster" className="inline-flex items-center gap-[3px] text-xs text-primary no-underline font-medium whitespace-nowrap hover:underline">View roster <ArrowRight size={12} /></Link>
              </div>
              {upcomingShifts.length === 0 ? (
                <div className="flex flex-col items-center gap-3 text-text-tertiary text-sm text-center pt-8 pb-4">
                  <Calendar size={32} className="text-border-strong" />
                  <p>No upcoming shifts this week.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {upcomingShifts.map((s) => {
                    const d = new Date(`${s.date}T00:00:00`);
                    const todayShift = isToday(d);
                    return (
                      <div key={s.id} className="flex items-center gap-3 p-3 bg-bg-subtle rounded-md">
                        <div className={cn('flex flex-col items-center justify-center w-11 h-11 bg-bg-muted rounded-md shrink-0 gap-px', todayShift && 'bg-primary text-white')}>
                          <span className={cn('text-[10px] font-semibold uppercase leading-none tracking-wider', todayShift ? 'text-inherit' : 'text-text-tertiary')}>{format(d, 'EEE')}</span>
                          <span className={cn('text-base font-bold leading-none', todayShift ? 'text-inherit' : 'text-text-primary')}>{format(d, 'd')}</span>
                        </div>
                        <div className="flex-1 flex flex-col gap-[3px]">
                          <span className="text-sm font-semibold text-text-primary">{format(d, 'EEE, MMM d')}</span>
                          <span className="flex items-center gap-1 text-xs text-text-secondary">
                            <Clock size={11} /> {s.startTime} – {s.endTime}
                          </span>
                        </div>
                        {todayShift && <span className="inline-flex items-center py-1 px-2 bg-primary-subtle text-primary rounded-full text-xs font-semibold shrink-0">Today</span>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Recent Notifications */}
            <div className="bg-bg-elevated border border-border-default rounded-lg p-5 shadow-(--shadow-sm)">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-semibold text-text-primary">Recent Notifications</span>
                <Link to="/notifications" className="inline-flex items-center gap-[3px] text-xs text-primary no-underline font-medium whitespace-nowrap hover:underline">View all <ArrowRight size={12} /></Link>
              </div>
              {recentNotifs.length === 0 ? (
                <div className="flex flex-col items-center gap-3 text-text-tertiary text-sm text-center pt-8 pb-4">
                  <Bell size={32} className="text-border-strong" />
                  <p>No recent notifications.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-0">
                  {recentNotifs.map((n) => (
                    <Link key={n.id} to="/notifications" className="flex items-start gap-3 py-3 px-2 border-b border-b-border-subtle no-underline rounded-md transition-colors duration-100 ease-ui last:border-b-0 hover:bg-bg-subtle">
                      <div className={cn('flex items-center justify-center w-8 h-8 rounded-full shrink-0 mt-0.5', notifIconClass(n.type))}>
                        {notifIcon(n.type)}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-text-primary block">{n.title}</span>
                        <span className="text-xs text-text-secondary block overflow-hidden text-ellipsis whitespace-nowrap">{n.message}</span>
                        <span className="text-xs text-text-tertiary block">
                          {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                        </span>
                      </div>
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-2" aria-label="Unread" />}
                    </Link>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>

        {/* ── Quick action bar ── */}
        <div className="flex items-center gap-3 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm) [@media(max-width:600px)]:flex-wrap">
          <Button onClick={() => navigate('/tickets/new')}>
            <Plus size={16} /> Create Ticket
          </Button>
          <Button variant="secondary" onClick={() => navigate('/tickets')}>
            <Ticket size={16} /> View My Tickets
          </Button>
          <Button variant="ghost" onClick={() => navigate('/roster')}>
            <Calendar size={16} /> View Roster
          </Button>
        </div>

      </div>
    </PageWrapper>
  );
}
