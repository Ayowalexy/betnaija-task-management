import type { ReactElement } from 'react';
import styles from './InsightsSkeleton.module.css';

export function InsightsSkeleton(): ReactElement {
  return (
    <div className={styles.wrap} aria-busy="true" aria-label="Loading insights">
      <div className={styles.kpis}>
        {Array.from({ length: 6 }, (_, i) => <div key={i} className={`${styles.block} ${styles.kpi}`} />)}
      </div>
      <div className={`${styles.block} ${styles.wide}`} />
      <div className={styles.row}>
        <div className={`${styles.block} ${styles.half}`} />
        <div className={`${styles.block} ${styles.half}`} />
      </div>
    </div>
  );
}
