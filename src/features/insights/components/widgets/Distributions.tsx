import type { ReactElement } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { LabelValue, PriorityRow } from '@/services/insights';
import { SERIES } from '../../constants';
import { fmtHours, fmtNumber, humanize } from '../../format';
import { Card, CompliancePill, Empty } from './Card';
import { ChartTooltip } from './ChartTooltip';
import styles from '../Insights.module.css';

const axis = { fontSize: 11, fill: 'var(--color-text-secondary)' };

/** Status has 9 categories — more than a categorical palette can carry — so it's one hue, ranked bars. */
export function StatusChart({ data }: { data: LabelValue[] }): ReactElement {
  const rows = data.map((d) => ({ ...d, name: humanize(d.label) }));
  return (
    <Card title="Tickets by current status" subtitle="Tickets created in the period, by where they are now">
      {!rows.length ? (
        <Empty />
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(160, rows.length * 34)}>
          <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }} barCategoryGap={6}>
            <CartesianGrid stroke="var(--chart-grid)" horizontal={false} />
            <XAxis type="number" allowDecimals={false} tick={axis} stroke="var(--chart-axis)" />
            <YAxis type="category" dataKey="name" width={96} tick={axis} stroke="var(--chart-axis)" />
            <Tooltip content={<ChartTooltip formatValue={(v) => fmtNumber(v)} />} cursor={{ fill: 'var(--color-bg-muted)' }} />
            <Bar dataKey="value" name="Tickets" fill={SERIES.single} radius={[0, 4, 4, 0]} maxBarSize={18} label={{ position: 'right', fontSize: 11, fill: 'var(--color-text-secondary)' }} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Card>
  );
}

export function PriorityTable({ data }: { data: PriorityRow[] }): ReactElement {
  const max = Math.max(0, ...data.map((d) => d.value));
  return (
    <Card title="Priority breakdown" subtitle="Volume, breaches, speed and SLA per priority">
      {!data.length ? (
        <Empty />
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Priority</th>
                <th>Tickets</th>
                <th className={styles.num}>Breached</th>
                <th className={styles.num}>Avg resolution</th>
                <th className={styles.num}>SLA</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.label}>
                  <td className={styles.strong}>{humanize(r.label)}</td>
                  <td>
                    <div className={styles.barCell}>
                      <div className={styles.barTrack} aria-hidden="true">
                        <div className={styles.barFill} style={{ width: `${max ? Math.max(2, (r.value / max) * 100) : 0}%` }} />
                      </div>
                      <span>{fmtNumber(r.value)}</span>
                    </div>
                  </td>
                  <td className={styles.num}>{fmtNumber(r.breached)}</td>
                  <td className={styles.num}>{fmtHours(r.avgResolutionHours)}</td>
                  <td className={styles.num}><CompliancePill value={r.complianceRate} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
