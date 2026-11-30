import type { ReactElement } from 'react';
import type { HeatCell } from '@/services/insights';
import { DOW_LABELS } from '../../constants';
import { Card, Empty } from './Card';
import styles from '../Insights.module.css';

const STEPS = 7;

/** Sequential single-hue scale: 0 is the lightest step, the busiest hour the darkest. */
export function Heatmap({ data, timezone }: { data: HeatCell[]; timezone: string }): ReactElement {
  const max = Math.max(0, ...data.map((c) => c.count));
  const lookup = new Map(data.map((c) => [`${c.dow}-${c.hour}`, c.count]));
  // Monday-first reads more naturally for a working week.
  const days = [1, 2, 3, 4, 5, 6, 0];
  const step = (v: number) => (v === 0 || max === 0 ? 0 : Math.min(STEPS - 1, Math.ceil((v / max) * (STEPS - 1))));

  return (
    <Card title="Demand heatmap" subtitle={`When tickets arrive — day × hour (${timezone})`} span="wide">
      {max === 0 ? (
        <Empty />
      ) : (
        <>
          <div className={styles.heatmap} role="table" aria-label="Tickets created by day of week and hour">
            <span />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className={styles.heatHour}>{h % 3 === 0 ? h : ''}</span>
            ))}
            {days.map((d) => (
              <div key={d} style={{ display: 'contents' }} role="row">
                <span className={styles.heatLabel}>{DOW_LABELS[d]}</span>
                {Array.from({ length: 24 }, (_, h) => {
                  const v = lookup.get(`${d}-${h}`) ?? 0;
                  return (
                    <span
                      key={h}
                      role="cell"
                      className={styles.heatCell}
                      style={{ background: `var(--heat-${step(v)})` }}
                      title={`${DOW_LABELS[d]} ${String(h).padStart(2, '0')}:00 — ${v} ticket${v === 1 ? '' : 's'}`}
                      aria-label={`${DOW_LABELS[d]} ${h}:00, ${v} tickets`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
          <div className={styles.legendRow}>
            <span>Fewer</span>
            <div className={styles.legendSwatches} aria-hidden="true">
              {Array.from({ length: STEPS }, (_, i) => (
                <span key={i} className={styles.legendSwatch} style={{ background: `var(--heat-${i})` }} />
              ))}
            </div>
            <span>More (peak {max}/hr)</span>
          </div>
        </>
      )}
    </Card>
  );
}
