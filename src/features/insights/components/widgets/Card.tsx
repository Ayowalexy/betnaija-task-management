import { cn } from '@/lib/cn';
import type { ReactElement, ReactNode } from 'react';

interface CardProps {
  title: string;
  subtitle?: string;
  span?: 'half' | 'wide' | 'third';
  actions?: ReactNode;
  children: ReactNode;
}

export function Card({ title, subtitle, span = 'half', actions, children }: CardProps): ReactElement {
  const cls = cn('col-span-6 bg-card-bg border border-card-border rounded-lg p-5 min-w-0 flex flex-col gap-4 break-inside-avoid [@media(max-width:1100px)]:col-span-12 print:mb-4 print:break-inside-avoid', span === 'wide' && 'col-span-12', span === 'third' && 'col-span-4 [@media(max-width:1100px)]:col-span-12');
  return (
    <section className={cls} aria-label={title}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="m-0 text-base font-semibold text-text-primary">{title}</h3>
          {subtitle && <p className="text-xs text-text-secondary mt-0.5">{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children = 'No data for this period.' }: { children?: ReactNode }): ReactElement {
  return <div className="py-6 px-0 text-center text-sm text-text-tertiary">{children}</div>;
}

/** Inline magnitude bar for tables — one hue, scaled to the column max. */
export function BarCell({ value, max, label }: { value: number; max: number; label?: string }): ReactElement {
  const pct = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2 min-w-30">
      <div className="flex-1 h-1.5 rounded-full bg-bg-muted overflow-hidden" aria-hidden="true">
        <div className="h-full rounded-full bg-(color:--series-1)" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-right! whitespace-nowrap">{label ?? value}</span>
    </div>
  );
}

/** SLA compliance as a status pill — colour plus the number, never colour alone. */
export function CompliancePill({ value }: { value: number | null }): ReactElement {
  if (value === null || value === undefined) return <span className="text-text-secondary">—</span>;
  const cls = value >= 90 ? 'bg-success-bg text-success-text' : value >= 75 ? 'bg-warning-bg text-warning-text' : 'bg-error-bg text-error-text';
  return <span className={cn('inline-block py-px px-2 rounded-full text-xs font-semibold', cls)}>{value.toFixed(1)}%</span>;
}
