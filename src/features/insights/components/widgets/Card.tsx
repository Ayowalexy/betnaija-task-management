import type { ReactElement, ReactNode } from 'react';
import styles from '../Insights.module.css';

interface CardProps {
  title: string;
  subtitle?: string;
  span?: 'half' | 'wide' | 'third';
  actions?: ReactNode;
  children: ReactNode;
}

export function Card({ title, subtitle, span = 'half', actions, children }: CardProps): ReactElement {
  const cls = [styles.card, span === 'wide' ? styles.wide : '', span === 'third' ? styles.third : '']
    .filter(Boolean)
    .join(' ');
  return (
    <section className={cls} aria-label={title}>
      <div className={styles.cardHeader}>
        <div>
          <h3 className={styles.cardTitle}>{title}</h3>
          {subtitle && <p className={styles.cardSubtitle}>{subtitle}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children = 'No data for this period.' }: { children?: ReactNode }): ReactElement {
  return <div className={styles.empty}>{children}</div>;
}

/** Inline magnitude bar for tables — one hue, scaled to the column max. */
export function BarCell({ value, max, label }: { value: number; max: number; label?: string }): ReactElement {
  const pct = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return (
    <div className={styles.barCell}>
      <div className={styles.barTrack} aria-hidden="true">
        <div className={styles.barFill} style={{ width: `${pct}%` }} />
      </div>
      <span className={styles.num}>{label ?? value}</span>
    </div>
  );
}

/** SLA compliance as a status pill — colour plus the number, never colour alone. */
export function CompliancePill({ value }: { value: number | null }): ReactElement {
  if (value === null || value === undefined) return <span className={styles.muted}>—</span>;
  const cls = value >= 90 ? styles.pillGood : value >= 75 ? styles.pillWarn : styles.pillBad;
  return <span className={`${styles.pill} ${cls}`}>{value.toFixed(1)}%</span>;
}
