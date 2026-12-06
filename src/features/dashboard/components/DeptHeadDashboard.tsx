import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, CheckCircle, Clock, Activity } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { formatDistanceToNow } from 'date-fns';
import { useAuthStore } from '../../../store/authStore';
import { useTicketStore } from '../../../store/ticketStore';
import { useRosterStore } from '../../../store/rosterStore';
import { queryTickets, recentTicketActivity, slaDeadline, TERMINAL_STATUSES } from '../../../services/tickets';
import { getUserById } from '../../../mocks/users';
import { DEPARTMENTS } from '../../../mocks/departments';
import { PageWrapper } from '../../../components/layout/PageWrapper';
import { Avatar } from '../../../components/ui/index';
import { StatCard } from './StatCard';

const WEEK_MS = 7 * 24 * 3600_000;

/** Local calendar date (YYYY-MM-DD) — roster dates are local days, not UTC. */
function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function DeptHeadDashboard() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const tickets = useTicketStore((s) => s.tickets);
  const shifts = useRosterStore((s) => s.shifts);
  const deptId = currentUser?.departmentId ?? null;
  const dept = DEPARTMENTS.find((d) => d.id === deptId);

  const [today] = useState(() => localDate());
  const [weekAgo] = useState(() => Date.now() - WEEK_MS);

  const stats = useMemo(() => {
    // Exact counts, scoped like the ticket list (department + own tickets).
    const openCount = queryTickets(tickets, currentUser, { statuses: ['open'], limit: 1 }).total;
    const inProgressCount = queryTickets(tickets, currentUser, { statuses: ['in_progress'], limit: 1 }).total;
    // Last 7 days, the same definitions as the insights KPIs.
    const deptTickets = tickets.filter((t) => t.departmentId === deptId);
    const resolved = deptTickets.filter((t) => t.resolvedAt && new Date(t.resolvedAt).getTime() >= weekAgo);
    const inSla = resolved.filter((t) => {
      const d = slaDeadline(t);
      return d !== null && new Date(t.resolvedAt!).getTime() <= d;
    });
    const slaRate = resolved.length ? Math.round((1000 * inSla.length) / resolved.length) / 10 : null;
    // Current open workload per person in the department.
    const people = dept ? [dept.headId, ...dept.memberIds] : [];
    const workloadData = people.map((uid) => ({
      name: getUserById(uid)?.name.split(' ')[0] ?? uid,
      tickets: deptTickets.filter((t) => t.assigneeId === uid && !TERMINAL_STATUSES.includes(t.status)).length,
    }));
    return { openCount, inProgressCount, resolvedThisWeek: resolved.length, slaRate, workloadData };
  }, [tickets, currentUser, deptId, dept, weekAgo]);

  const todayShifts = shifts.filter((s) => s.date === today && (!deptId || s.departmentId === deptId));
  const recentActivity = useMemo(() => recentTicketActivity(tickets, currentUser, 5), [tickets, currentUser]);

  const { openCount, inProgressCount, resolvedThisWeek, slaRate, workloadData } = stats;
  const title = `${dept?.name ?? 'Department'} Dashboard`;

  return (
    <PageWrapper title={title} subtitle="Your department at a glance">
      <div className="grid grid-cols-4 gap-4 mb-6">
        <StatCard title="Open" value={openCount} icon={<Ticket size={20} color="var(--color-info)" />} iconBg="var(--color-info-bg)" />
        <StatCard title="In Progress" value={inProgressCount} icon={<Clock size={20} color="var(--color-warning)" />} iconBg="var(--color-warning-bg)" />
        <StatCard title="Resolved This Week" value={resolvedThisWeek} icon={<CheckCircle size={20} color="var(--color-success)" />} iconBg="var(--color-success-bg)" />
        <StatCard title="SLA Compliance" value={slaRate === null ? '—' : `${slaRate}%`} icon={<Activity size={20} color="var(--color-primary)" />} iconBg="var(--color-primary-subtle)" />
      </div>

      <div className="grid grid-cols-[2fr_1fr] gap-4 mb-6">
        <div className="bg-card-bg border border-card-border rounded-lg p-5 shadow-(--color-card-shadow)">
          <h3 className="text-sm font-semibold text-text-primary mb-4">Team Workload</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={workloadData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" />
              <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--color-text-tertiary)' }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: 'var(--color-text-tertiary)' }} width={70} />
              <Tooltip contentStyle={{ fontSize: 12, background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-default)', borderRadius: 8 }} />
              <Bar dataKey="tickets" fill="var(--color-primary)" radius={[0, 4, 4, 0]} name="Tickets" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-card-bg border border-card-border rounded-lg p-5 shadow-(--color-card-shadow)">
          <h3 className="text-sm font-semibold text-text-primary mb-4">On Duty Today</h3>
          <div className="flex flex-col gap-3">
            {todayShifts.length === 0 ? (
              <p className="text-sm text-text-tertiary text-center py-4 px-0">No shifts scheduled today</p>
            ) : (
              todayShifts.map((shift) => {
                const user = getUserById(shift.userId);
                const name = user?.name ?? 'Team member';
                return (
                  <div key={shift.id} className="flex items-center gap-3 p-3 bg-primary-subtle rounded-md">
                    <Avatar initials={user?.avatarInitials ?? name.slice(0, 2).toUpperCase()} color={user?.avatarColor ?? '#4F6EF7'} size="sm" online={user?.isOnline} />
                    <div>
                      <div className="text-sm font-semibold text-primary">{name}</div>
                      <div className="text-xs text-text-secondary">{shift.startTime} – {shift.endTime}</div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="bg-card-bg border border-card-border rounded-lg p-5 shadow-(--color-card-shadow)">
        <h3 className="text-sm font-semibold text-text-primary mb-4">Recent Activity</h3>
        {recentActivity.length === 0 && <p className="text-sm text-text-tertiary m-0">No recent activity.</p>}
        {recentActivity.map((a) => (
          <div key={a.id} className="flex items-start gap-3 py-3 px-0 border-b border-b-border-subtle last:border-b-0">
            <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-[5px]" />
            <div>
              <p className="text-xs font-medium text-text-primary mb-0.5">
                <Link to={`/tickets/${a.ticketId}`} className="text-primary no-underline font-medium text-xs">{a.ticketTitle}</Link>
              </p>
              <span className="text-[11px] text-text-tertiary">
                {a.isActivityEntry ? a.activityText : `${a.authorName ? `${a.authorName}: ` : ''}${a.content.slice(0, 60)}${a.content.length > 60 ? '…' : ''}`}
                {' · '}
                {formatDistanceToNow(new Date(a.createdAt), { addSuffix: true })}
              </span>
            </div>
          </div>
        ))}
      </div>
    </PageWrapper>
  );
}
