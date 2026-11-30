import type { ReactElement } from 'react';
import type { HeatCell } from '@/services/insights';
import { DOW_LABELS } from '../../constants';
import { Card, Empty } from './Card';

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
          <div className="grid grid-cols-[36px_repeat(24,_minmax(14px,_1fr))] gap-0.5 text-[10px] text-text-secondary" role="table" aria-label="Tickets created by day of week and hour">
            <span />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className="text-center">{h % 3 === 0 ? h : ''}</span>
            ))}
            {days.map((d) => (
              <div className="contents" key={d} role="row">
                <span className="flex items-center">{DOW_LABELS[d]}</span>
                {Array.from({ length: 24 }, (_, h) => {
                  const v = lookup.get(`${d}-${h}`) ?? 0;
                  return (
                    <span
                      key={h}
                      role="cell"
                      className="aspect-square rounded-[3px] min-h-3.5"
                      style={{ background: `var(--heat-${step(v)})` }}
                      title={`${DOW_LABELS[d]} ${String(h).padStart(2, '0')}:00 — ${v} ticket${v === 1 ? '' : 's'}`}
                      aria-label={`${DOW_LABELS[d]} ${h}:00, ${v} tickets`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <span>Fewer</span>
            <div className="flex gap-0.5" aria-hidden="true">
              {Array.from({ length: STEPS }, (_, i) => (
                <span key={i} className="w-3.5 h-2.5 rounded-[2px]" style={{ background: `var(--heat-${i})` }} />
              ))}
            </div>
            <span>More (peak {max}/hr)</span>
          </div>
        </>
      )}
    </Card>
  );
}
