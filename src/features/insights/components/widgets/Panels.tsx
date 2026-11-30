import type { ReactElement } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { InsightsData } from '@/services/insights';
import { formatRole } from '@/lib/roles';
import { SERIES } from '../../constants';
import { bucketLabel, fmtMoney, fmtNumber, fmtPct } from '../../format';
import { BarCell, Card, Empty } from './Card';
import { ChartTooltip } from './ChartTooltip';
import styles from '../Insights.module.css';

const axis = { fontSize: 11, fill: 'var(--color-text-secondary)' };

function MiniStat({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <div className={styles.miniStat}>
      <span className={styles.kpiLabel}>{label}</span>
      <span className={styles.miniStatValue}>{value}</span>
    </div>
  );
}

export function BacklogChart({ backlog }: { backlog: NonNullable<InsightsData['backlog']> }): ReactElement {
  const total = backlog.buckets.reduce((s, b) => s + b.value, 0);
  return (
    <Card title="Backlog aging" subtitle={`${fmtNumber(total)} open tickets right now · ${fmtNumber(backlog.overdue)} past SLA`}>
      {total === 0 ? (
        <Empty>No open tickets.</Empty>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={backlog.buckets} margin={{ top: 16, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="label" tick={axis} stroke="var(--chart-axis)" interval={0} />
            <YAxis allowDecimals={false} tick={axis} stroke="var(--chart-axis)" />
            <Tooltip content={<ChartTooltip formatValue={(v) => fmtNumber(v)} />} cursor={{ fill: 'var(--color-bg-muted)' }} />
            <Bar dataKey="value" name="Open tickets" fill={SERIES.single} radius={[4, 4, 0, 0]} maxBarSize={40} label={{ position: 'top', fontSize: 11, fill: 'var(--color-text-secondary)' }} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

export function UtilitiesPanel({ data }: { data: NonNullable<InsightsData['utilities']> }): ReactElement {
  const max = Math.max(0, ...data.byUtility.map((u) => u.count));
  return (
    <Card title="Utility requests" subtitle="Bookings of shared utilities (rooms, vehicles, equipment…)">
      <div className={styles.statRow}>
        <MiniStat label="Requests" value={fmtNumber(data.total)} />
        <MiniStat label="Awaiting decision" value={fmtNumber(data.pending)} />
        <MiniStat label="Approval rate" value={fmtPct(data.approvalRate)} />
      </div>
      {!data.byUtility.length ? (
        <Empty>No utility requests in this period.</Empty>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Utility</th><th>Requests</th><th className={styles.num}>Approved</th><th className={styles.num}>Rejected</th><th className={styles.num}>Pending</th></tr>
            </thead>
            <tbody>
              {data.byUtility.map((u) => (
                <tr key={u.utility}>
                  <td className={styles.strong}>{u.utility}</td>
                  <td><BarCell value={u.count} max={max} /></td>
                  <td className={styles.num}>{u.approved}</td>
                  <td className={styles.num}>{u.rejected}</td>
                  <td className={styles.num}>{u.pending}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function PaymentsPanel({ data, granularity }: { data: NonNullable<InsightsData['payments']>; granularity: 'day' | 'week' | 'month' }): ReactElement {
  const fmtLabel = (b: string) => bucketLabel(b, granularity);
  return (
    <Card title="Payments" subtitle="Disbursements initiated from resolved tickets">
      <div className={styles.statRow}>
        <MiniStat label="Completed" value={fmtMoney(data.completedAmount, data.currency)} />
        <MiniStat label="Pending" value={fmtMoney(data.pendingAmount, data.currency)} />
        <MiniStat label="Payments" value={fmtNumber(data.count)} />
        <MiniStat label="Failed" value={fmtNumber(data.failedCount)} />
      </div>
      {!data.trend.some((p) => p.amount > 0) ? (
        <Empty>No completed payments in this period.</Empty>
      ) : (
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data.trend} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="bucket" tickFormatter={fmtLabel} tick={axis} stroke="var(--chart-axis)" minTickGap={24} />
            <YAxis tick={axis} stroke="var(--chart-axis)" tickFormatter={(v: number) => new Intl.NumberFormat(undefined, { notation: 'compact' }).format(v)} />
            <Tooltip content={<ChartTooltip labelFormatter={fmtLabel} formatValue={(v) => fmtMoney(v, data.currency)} />} cursor={{ fill: 'var(--color-bg-muted)' }} />
            <Bar dataKey="amount" name="Completed" fill={SERIES.amount} radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

export function UsersPanel({ data }: { data: NonNullable<InsightsData['users']> }): ReactElement {
  const maxDept = Math.max(0, ...data.byDepartment.map((d) => d.value));
  const adoption = data.active ? (100 * data.activeInPeriod) / data.active : null;
  return (
    <Card title="People & adoption" subtitle="Accounts and how many actually used the platform this period" span="wide">
      <div className={styles.statRow}>
        <MiniStat label="Accounts" value={fmtNumber(data.total)} />
        <MiniStat label="Active accounts" value={fmtNumber(data.active)} />
        <MiniStat label="Disabled" value={fmtNumber(data.suspended)} />
        <MiniStat label="Signed in this period" value={fmtNumber(data.activeInPeriod)} />
        <MiniStat label="Adoption" value={fmtPct(adoption)} />
        <MiniStat label="New this period" value={fmtNumber(data.joinedInPeriod)} />
      </div>
      <div className={styles.grid}>
        <div className={styles.third} style={{ gridColumn: 'span 4' }}>
          <table className={styles.table}>
            <thead><tr><th>Role</th><th className={styles.num}>Users</th></tr></thead>
            <tbody>
              {data.byRole.map((r) => (
                <tr key={r.label}><td>{formatRole(r.label)}</td><td className={styles.num}>{fmtNumber(r.value)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ gridColumn: 'span 8', minWidth: 0 }}>
          <table className={styles.table}>
            <thead><tr><th>Department</th><th>Users</th></tr></thead>
            <tbody>
              {data.byDepartment.map((d) => (
                <tr key={d.label}><td>{d.label}</td><td><BarCell value={d.value} max={maxDept} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}
