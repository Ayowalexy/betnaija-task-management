import type { ReactElement } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { TrendPoint } from '@/services/insights';
import { SERIES } from '../../constants';
import { bucketLabel, fmtNumber } from '../../format';
import { Card, Empty } from './Card';
import { ChartTooltip } from './ChartTooltip';

interface Props {
  trend: TrendPoint[];
  granularity: 'day' | 'week' | 'month';
  /** 'volume' renders only the volume chart (the lighter admin / dept-head views). */
  variant?: 'full' | 'volume';
}

const axis = { fontSize: 11, fill: 'var(--color-text-secondary)' };

/** Two charts, not one dual-axis chart: counts and percentages never share a y-scale. */
export function TrendCharts({ trend, granularity, variant = 'full' }: Props): ReactElement {
  const fmtLabel = (b: string) => bucketLabel(b, granularity);
  const hasData = trend.some((p) => p.created || p.resolved);
  return (
    <>
      <Card title="Volume trend" subtitle="Tickets created vs resolved per interval" span="wide">
        {!hasData ? (
          <Empty />
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={trend} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis dataKey="bucket" tickFormatter={fmtLabel} tick={axis} stroke="var(--chart-axis)" minTickGap={24} />
              <YAxis allowDecimals={false} tick={axis} stroke="var(--chart-axis)" />
              <Tooltip
                content={<ChartTooltip labelFormatter={fmtLabel} formatValue={(v) => fmtNumber(v)} />}
                cursor={{ stroke: 'var(--chart-axis)' }}
              />
              <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="created" name="Created" stroke={SERIES.created} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              <Line type="monotone" dataKey="resolved" name="Resolved" stroke={SERIES.resolved} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
              <Line type="monotone" dataKey="breached" name="Breached SLA" stroke={SERIES.breached} strokeWidth={2} strokeDasharray="4 3" dot={false} activeDot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>
      {variant === 'full' && (
        <>
      <Card title="SLA compliance trend" subtitle="% of tickets resolved within deadline, per interval">
        {!trend.some((p) => p.complianceRate !== null) ? (
          <Empty>No tickets were resolved in this period.</Empty>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trend} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis dataKey="bucket" tickFormatter={fmtLabel} tick={axis} stroke="var(--chart-axis)" minTickGap={24} />
              <YAxis domain={[0, 100]} unit="%" tick={axis} stroke="var(--chart-axis)" />
              <Tooltip content={<ChartTooltip labelFormatter={fmtLabel} formatValue={(v) => `${v.toFixed(1)}%`} />} />
              <Line type="monotone" dataKey="complianceRate" name="Compliance" stroke={SERIES.compliance} strokeWidth={2} connectNulls dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>
      <Card title="Resolution time trend" subtitle="Average hours to resolve, per interval">
        {!trend.some((p) => p.avgResolutionHours !== null) ? (
          <Empty>No tickets were resolved in this period.</Empty>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={trend} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis dataKey="bucket" tickFormatter={fmtLabel} tick={axis} stroke="var(--chart-axis)" minTickGap={24} />
              <YAxis unit="h" tick={axis} stroke="var(--chart-axis)" />
              <Tooltip content={<ChartTooltip labelFormatter={fmtLabel} formatValue={(v) => `${v.toFixed(1)}h`} />} />
              <Line type="monotone" dataKey="avgResolutionHours" name="Avg resolution" stroke={SERIES.single} strokeWidth={2} connectNulls dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>
        </>
      )}
    </>
  );
}
