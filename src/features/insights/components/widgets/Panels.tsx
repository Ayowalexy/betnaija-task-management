import type { ReactElement } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { InsightsData } from '@/services/insights';
import { formatRole } from '@/lib/roles';
import { SERIES } from '../../constants';
import { fmtNumber, fmtPct } from '../../format';
import { BarCell, Card, Empty } from './Card';
import { ChartTooltip } from './ChartTooltip';

const axis = { fontSize: 11, fill: 'var(--color-text-secondary)' };

function MiniStat({ label, value }: { label: string; value: string }): ReactElement {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-text-secondary font-medium">{label}</span>
      <span className="text-xl font-bold text-text-primary tabular-nums">{value}</span>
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
      <div className="grid grid-cols-[repeat(auto-fit,_minmax(110px,_1fr))] gap-3">
        <MiniStat label="Requests" value={fmtNumber(data.total)} />
        <MiniStat label="Awaiting decision" value={fmtNumber(data.pending)} />
        <MiniStat label="Approval rate" value={fmtPct(data.approvalRate)} />
      </div>
      {!data.byUtility.length ? (
        <Empty>No utility requests in this period.</Empty>
      ) : (
        <div className="overflow-x-auto my-0 -mx-2">
          <table className="w-full border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-text-secondary [&_th]:p-2 [&_th]:border-b [&_th]:border-b-border-default [&_th]:whitespace-nowrap [&_td]:p-2 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:text-text-primary [&_td]:align-middle [&_tr:last-child_td]:border-b-0">
            <thead>
              <tr><th>Utility</th><th>Requests</th><th className="text-right! whitespace-nowrap">Approved</th><th className="text-right! whitespace-nowrap">Rejected</th><th className="text-right! whitespace-nowrap">Pending</th></tr>
            </thead>
            <tbody>
              {data.byUtility.map((u) => (
                <tr key={u.utility}>
                  <td className="font-semibold">{u.utility}</td>
                  <td><BarCell value={u.count} max={max} /></td>
                  <td className="text-right! whitespace-nowrap">{u.approved}</td>
                  <td className="text-right! whitespace-nowrap">{u.rejected}</td>
                  <td className="text-right! whitespace-nowrap">{u.pending}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export function UsersPanel({ data }: { data: NonNullable<InsightsData['users']> }): ReactElement {
  const maxDept = Math.max(0, ...data.byDepartment.map((d) => d.value));
  const adoption = data.active ? (100 * data.activeInPeriod) / data.active : null;
  return (
    <Card title="People & adoption" subtitle="Accounts and how many actually used the platform this period" span="wide">
      <div className="grid grid-cols-[repeat(auto-fit,_minmax(110px,_1fr))] gap-3">
        <MiniStat label="Accounts" value={fmtNumber(data.total)} />
        <MiniStat label="Active accounts" value={fmtNumber(data.active)} />
        <MiniStat label="Disabled" value={fmtNumber(data.suspended)} />
        <MiniStat label="Signed in this period" value={fmtNumber(data.activeInPeriod)} />
        <MiniStat label="Adoption" value={fmtPct(adoption)} />
        <MiniStat label="New this period" value={fmtNumber(data.joinedInPeriod)} />
      </div>
      <div className="grid grid-cols-12 gap-4 print:block">
        <div className="col-span-4 [@media(max-width:1100px)]:col-span-12">
          <table className="w-full border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-text-secondary [&_th]:p-2 [&_th]:border-b [&_th]:border-b-border-default [&_th]:whitespace-nowrap [&_td]:p-2 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:text-text-primary [&_td]:align-middle [&_tr:last-child_td]:border-b-0">
            <thead><tr><th>Role</th><th className="text-right! whitespace-nowrap">Users</th></tr></thead>
            <tbody>
              {data.byRole.map((r) => (
                <tr key={r.label}><td>{formatRole(r.label)}</td><td className="text-right! whitespace-nowrap">{fmtNumber(r.value)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="col-span-8 min-w-0">
          <table className="w-full border-collapse text-sm tabular-nums [&_th]:text-left [&_th]:text-xs [&_th]:font-semibold [&_th]:text-text-secondary [&_th]:p-2 [&_th]:border-b [&_th]:border-b-border-default [&_th]:whitespace-nowrap [&_td]:p-2 [&_td]:border-b [&_td]:border-b-border-subtle [&_td]:text-text-primary [&_td]:align-middle [&_tr:last-child_td]:border-b-0">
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
