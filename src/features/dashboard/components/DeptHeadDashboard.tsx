import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, CheckCircle, Clock, Activity } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { formatDistanceToNow } from 'date-fns';
import { useAuthStore } from '@/store/authStore';
import { ticketsApi } from '@/api/tickets';
import type { TicketActivity } from '@/api/tickets';
import { rosterApi } from '@/api/roster';
import { insightsApi } from '@/api/insights';
import type { InsightKpis, AgentRow } from '@/api/insights';
import type { Shift } from '@/types/index';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Avatar } from '@/components/ui/index';
import { StatCard } from './StatCard';

/** Local calendar date (YYYY-MM-DD) — roster dates are local days, not UTC. */
function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function DeptHeadDashboard() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const deptName = currentUser?.departmentName;

  const [openCount, setOpenCount] = useState(0);
  const [inProgressCount, setInProgressCount] = useState(0);
  const [kpis, setKpis] = useState<InsightKpis | null>(null);
  const [agents, setAgents] = useState<AgentRow[]>([]);
  const [todayShifts, setTodayShifts] = useState<Shift[]>([]);
  const [recentActivity, setRecentActivity] = useState<TicketActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const today = localDate();
    // Ticket lists are scoped to the department server-side; `total` gives exact counts.
    Promise.all([
      ticketsApi.list({ statuses: ['open'], limit: 1 }),
      ticketsApi.list({ statuses: ['in_progress'], limit: 1 }),
      insightsApi.get({ datePreset: 'last_7_days', sections: ['kpis', 'agents'] }),
      rosterApi.list({ dateFrom: today, dateTo: today }),
      ticketsApi.activity(5),
    ]).then(([openRes, progressRes, insights, shifts, activity]) => {
      setOpenCount(openRes.total);
      setInProgressCount(progressRes.total);
      setKpis(insights.kpis ?? null);
      setAgents(insights.agents ?? []);
      setTodayShifts(shifts.data.filter((s) => !currentUser?.departmentId || s.departmentId === currentUser.departmentId));
      setRecentActivity(activity);
    }).catch(() => setLoadError(true)).finally(() => setLoading(false));
  }, [currentUser?.departmentId]);

  // Current open workload per person (from the insights "agents" section).
  const workloadData = agents.map((a) => ({ name: a.name.split(' ')[0], tickets: a.open }));
  const resolvedThisWeek = kpis?.ticketsResolved ?? 0;
  const slaRate = kpis?.slaComplianceRate ?? null;
  const title = `${deptName ?? 'Department'} Dashboard`;

  if (loading || loadError) {
    return (
      <PageWrapper title={title} subtitle="Your department at a glance">
        <p className="p-8 text-sm text-text-secondary">{loadError ? "Couldn't load the dashboard. Refresh to try again." : 'Loading…'}</p>
      </PageWrapper>
    );
  }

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
                const name = shift.userName ?? 'Team member';
                return (
                  <div key={shift.id} className="flex items-center gap-3 p-3 bg-primary-subtle rounded-md">
                    <Avatar initials={shift.userInitials ?? name.slice(0, 2).toUpperCase()} color={shift.userColor ?? '#4F6EF7'} size="sm" />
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
