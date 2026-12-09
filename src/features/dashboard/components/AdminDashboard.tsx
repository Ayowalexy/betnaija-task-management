import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, AlertCircle, Clock, Activity, Download } from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { useTickets } from '@/queries/tickets';
import { useAnalytics } from '@/queries/insights';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button, Modal } from '@/components/ui/index';
import type { Ticket as TicketType } from '@/types/index';
import { StatCard } from './StatCard';

// Every status except the two terminal ones — "still needs attention".
const NON_TERMINAL_STATUSES: TicketType['status'][] = [
  'open', 'in_progress', 'pending', 'transferred', 'escalated', 'defaulted', 'rejected',
];

export function AdminDashboard() {
  const [reportOpen, setReportOpen] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  // Start of this week (local Sunday 00:00), fixed for the life of the page so the key is stable.
  const [weekStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - d.getDay());
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  });
  const dueQuery = useTickets({ dateFrom: weekStart, statuses: NON_TERMINAL_STATUSES, limit: 5 });
  // Exact, all-time counts from list totals. /analytics only covers tickets created in the last
  // ~6 months and is cached server-side for a minute, so it feeds the charts and SLA card only.
  const allQuery = useTickets({ limit: 1 });
  const openQuery = useTickets({ statuses: ['open'], limit: 1 });
  const progressQuery = useTickets({ statuses: ['in_progress'], limit: 1 });
  const analyticsQuery = useAnalytics();
  const queries = [dueQuery, allQuery, openQuery, progressQuery, analyticsQuery];
  const dueThisWeek = dueQuery.data?.data ?? [];
  const analytics = analyticsQuery.data ?? null;
  const loading = queries.some((q) => q.isPending);
  const failed = queries.filter((q) => q.isError && !q.data);
  const loadError = failed.length > 0;

  function retry() {
    failed.forEach((q) => void q.refetch());
  }

  const total = allQuery.data?.total ?? 0;
  const open = openQuery.data?.total ?? 0;
  const inProgress = progressQuery.data?.total ?? 0;
  const breached = analytics?.summary?.currentlyBreached ?? 0;
  const overdue = analytics?.recentBreaches.slice(0, 5) ?? [];

  // Real month-over-month change from the trend chart below — omitted (not faked) without history.
  const volume = analytics?.monthlyVolume ?? [];
  const totalTrend = volume.length >= 2
    ? (() => {
        const prev = volume[volume.length - 2].count;
        const curr = volume[volume.length - 1].count;
        if (prev === 0) return null;
        return { value: Math.round(((curr - prev) / prev) * 1000) / 10, label: 'vs last month' };
      })()
    : null;

  if (loadError) {
    return (
      <PageWrapper title="Admin Dashboard" subtitle="System-wide overview">
        <div className="flex flex-col items-start gap-3 p-8">
          <p className="m-0 text-sm text-text-secondary">
            Couldn&apos;t load the dashboard. {failed[0]?.error?.message}
          </p>
          <Button variant="secondary" size="sm" onClick={retry}>Try again</Button>
        </div>
      </PageWrapper>
    );
  }

  if (loading) {
    return (
      <PageWrapper title="Admin Dashboard" subtitle="System-wide overview">
        <p className="p-8 text-sm text-text-secondary">Loading…</p>
      </PageWrapper>
    );
  }

  return (
    <PageWrapper
      title="Admin Dashboard"
      subtitle="System-wide overview"
      actions={
        <Button variant="outline" size="sm" leftIcon={<Download size={14} />} onClick={() => setReportOpen(true)}>
          Generate PDF Report
        </Button>
      }
    >
      <div className="grid grid-cols-4 gap-4 mb-6">
        <StatCard title="Total Tickets" value={total} icon={<Ticket size={20} color="var(--color-primary)" />} iconBg="var(--color-primary-subtle)" trend={totalTrend ?? undefined} />
        <StatCard title="Open Tickets" value={open} icon={<Activity size={20} color="var(--color-info)" />} iconBg="var(--color-info-bg)" />
        <StatCard title="In Progress" value={inProgress} icon={<Clock size={20} color="var(--color-warning)" />} iconBg="var(--color-warning-bg)" />
        <StatCard title="SLA Breached" value={breached} icon={<AlertCircle size={20} color="var(--color-error)" />} iconBg="var(--color-error-bg)" />
      </div>

      <div className="grid grid-cols-[2fr_1fr_1fr] gap-4 mb-6">
        <div className="bg-card-bg border border-card-border rounded-lg p-5 shadow-(--color-card-shadow)">
          <h3 className="text-sm font-semibold text-text-primary mb-4">Monthly Ticket Volume</h3>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={analytics?.monthlyVolume ?? []}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--color-text-tertiary)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'var(--color-text-tertiary)' }} />
              <Tooltip contentStyle={{ background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-default)', borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey="count" stroke="var(--color-primary)" strokeWidth={2} dot={{ r: 3, fill: 'var(--color-primary)' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-card-bg border border-card-border rounded-lg p-5 shadow-(--color-card-shadow)">
          <h3 className="text-sm font-semibold text-text-primary mb-4">SLA Compliance by Dept</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={analytics?.slaCompliance ?? []} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" />
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: 'var(--color-text-tertiary)' }} />
              <YAxis type="category" dataKey="department" tick={{ fontSize: 10, fill: 'var(--color-text-tertiary)' }} width={80} />
              <Tooltip contentStyle={{ fontSize: 12, background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-default)', borderRadius: 8 }} />
              <Bar dataKey="complianceRate" fill="var(--color-primary)" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-card-bg border border-card-border rounded-lg p-5 shadow-(--color-card-shadow)">
          <h3 className="text-sm font-semibold text-text-primary mb-4">Tickets by Status</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={analytics?.ticketsByStatus ?? []} dataKey="value" nameKey="label" cx="50%" cy="50%" innerRadius={45} outerRadius={70}>
                {(analytics?.ticketsByStatus ?? []).map((entry) => (
                  <Cell key={entry.label} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={{ fontSize: 12, background: 'var(--color-bg-elevated)', border: '1px solid var(--color-border-default)', borderRadius: 8 }} />
              <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_1fr] gap-4 mb-6">
        <div className="bg-card-bg border border-card-border rounded-lg p-5 shadow-(--color-card-shadow)">
          <h3 className="text-sm font-semibold text-text-primary mb-4">Overdue Tickets</h3>
          <table className="w-full border-collapse text-xs [&_th]:text-left [&_th]:py-2 [&_th]:px-3 [&_th]:text-text-tertiary [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wider [&_th]:border-b [&_th]:border-b-border-default [&_td]:py-2 [&_td]:px-3 [&_td]:text-text-primary [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:align-middle [&_tr:last-child_td]:border-b-0 [&_tr:hover_td]:bg-bg-subtle">
            <thead><tr><th>Ticket</th><th>Dept</th><th>Overdue</th></tr></thead>
            <tbody>
              {overdue.map((b) => (
                <tr key={b.ticketId}>
                  <td><Link to={`/tickets/${b.ticketId}`} className="text-primary no-underline font-medium hover:underline">{b.title.length > 28 ? `${b.title.slice(0, 28)}…` : b.title}</Link></td>
                  <td>{b.department}</td>
                  <td><span className="inline-flex py-0.5 px-1.5 rounded-full bg-error-bg text-error text-[10px] font-semibold">{b.hoursOverdue}h</span></td>
                </tr>
              ))}
              {overdue.length === 0 && <tr><td colSpan={3} className="text-text-tertiary!">No overdue tickets.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="bg-card-bg border border-card-border rounded-lg p-5 shadow-(--color-card-shadow)">
          <h3 className="text-sm font-semibold text-text-primary mb-4">Tickets Due This Week</h3>
          <table className="w-full border-collapse text-xs [&_th]:text-left [&_th]:py-2 [&_th]:px-3 [&_th]:text-text-tertiary [&_th]:font-medium [&_th]:uppercase [&_th]:tracking-wider [&_th]:border-b [&_th]:border-b-border-default [&_td]:py-2 [&_td]:px-3 [&_td]:text-text-primary [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:align-middle [&_tr:last-child_td]:border-b-0 [&_tr:hover_td]:bg-bg-subtle">
            <thead><tr><th>Ticket</th><th>Priority</th><th>Status</th></tr></thead>
            <tbody>
              {dueThisWeek.slice(0, 5).map((t) => (
                <tr key={t.id}>
                  <td><Link to={`/tickets/${t.id}`} className="text-primary no-underline font-medium hover:underline">{t.title.length > 28 ? `${t.title.slice(0, 28)}…` : t.title}</Link></td>
                  <td>{t.priorityConfirmed === false ? 'awaiting' : t.priority}</td>
                  <td>{t.status.replace('_', ' ')}</td>
                </tr>
              ))}
              {dueThisWeek.length === 0 && <tr><td colSpan={3} className="text-text-tertiary!">Nothing new this week.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Generate PDF Report"
        footer={
          <div className="flex gap-2 justify-end">
            <Button variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={() => { window.print(); setReportOpen(false); }}>Download</Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <p className="m-0 text-sm text-text-secondary">Select a date range for the report.</p>
          <div className="grid grid-cols-[1fr_1fr] gap-3">
            <div>
              <label className="text-xs font-medium text-text-secondary block mb-1">From</label>
              <input className="w-full py-2 px-3 border border-border-default rounded-md bg-bg-subtle text-text-primary text-sm outline-none box-border" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-text-secondary block mb-1">To</label>
              <input className="w-full py-2 px-3 border border-border-default rounded-md bg-bg-subtle text-text-primary text-sm outline-none box-border" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            </div>
          </div>
        </div>
      </Modal>
    </PageWrapper>
  );
}
