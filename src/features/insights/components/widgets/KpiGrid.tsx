import type { ReactElement } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { InsightKpis } from '@/services/insights';
import { deltaPct, fmtHours, fmtNumber, fmtPct } from '../../format';
import styles from '../Insights.module.css';

type Direction = 'up' | 'down' | 'none';

interface KpiDef {
  key: keyof InsightKpis;
  label: string;
  format: (v: number | null) => string;
  /** Which direction is an improvement; 'none' for snapshots with no comparison. */
  better: Direction;
  hint?: string;
  /** Snapshot metrics (current backlog etc.) have no meaningful previous-period value. */
  snapshot?: boolean;
}

const KPIS: KpiDef[] = [
  { key: 'ticketsCreated', label: 'Tickets created', format: fmtNumber, better: 'none' },
  { key: 'ticketsResolved', label: 'Tickets resolved', format: fmtNumber, better: 'up' },
  { key: 'resolutionRate', label: 'Resolved vs created', format: fmtPct, better: 'up', hint: 'Throughput ratio' },
  { key: 'slaComplianceRate', label: 'SLA compliance', format: fmtPct, better: 'up', hint: 'Resolved within deadline' },
  { key: 'slaBreaches', label: 'SLA breaches', format: fmtNumber, better: 'down' },
  { key: 'avgResolutionHours', label: 'Avg resolution', format: fmtHours, better: 'down' },
  { key: 'medianResolutionHours', label: 'Median resolution', format: fmtHours, better: 'down' },
  { key: 'p90ResolutionHours', label: '90th pct resolution', format: fmtHours, better: 'down', hint: '9 in 10 resolved faster' },
  { key: 'openBacklog', label: 'Open backlog', format: fmtNumber, better: 'none', snapshot: true, hint: 'Right now' },
  { key: 'unassignedNow', label: 'Unassigned', format: fmtNumber, better: 'none', snapshot: true, hint: 'Open with no owner' },
  { key: 'escalatedNow', label: 'Escalated', format: fmtNumber, better: 'none', snapshot: true, hint: 'Currently escalated' },
  { key: 'transfers', label: 'Transfers', format: fmtNumber, better: 'down', hint: 'Between departments' },
];

function Delta({ current, previous, better }: { current: number | null; previous: number | null; better: Direction }): ReactElement | null {
  const d = deltaPct(current, previous);
  if (d === null) return <span className={`${styles.delta} ${styles.deltaFlat}`}>No prior data</span>;
  const rounded = Math.round(d * 10) / 10;
  if (rounded === 0) {
    return <span className={`${styles.delta} ${styles.deltaFlat}`}><Minus size={12} aria-hidden="true" /> No change</span>;
  }
  const up = rounded > 0;
  const good = better === 'none' ? null : (better === 'up') === up;
  const cls = good === null ? styles.deltaFlat : good ? styles.deltaGood : styles.deltaBad;
  return (
    <span className={`${styles.delta} ${cls}`}>
      {up ? <ArrowUpRight size={12} aria-hidden="true" /> : <ArrowDownRight size={12} aria-hidden="true" />}
      {Math.abs(rounded)}% vs prev.
    </span>
  );
}

export function KpiGrid({ kpis, previous, keys }: { kpis: InsightKpis; previous: InsightKpis; keys?: (keyof InsightKpis)[] }): ReactElement {
  const shown = keys ? keys.map((key) => KPIS.find((k) => k.key === key)!).filter(Boolean) : KPIS;
  return (
    <div className={styles.kpiGrid}>
      {shown.map((k) => (
        <div key={k.key} className={styles.kpi}>
          <span className={styles.kpiLabel}>{k.label}</span>
          <span className={styles.kpiValue}>{k.format(kpis[k.key])}</span>
          {k.snapshot ? (
            <span className={styles.kpiHint}>{k.hint}</span>
          ) : (
            <>
              <Delta current={kpis[k.key]} previous={previous[k.key]} better={k.better} />
              {k.hint && <span className={styles.kpiHint}>{k.hint}</span>}
            </>
          )}
        </div>
      ))}
    </div>
  );
}
