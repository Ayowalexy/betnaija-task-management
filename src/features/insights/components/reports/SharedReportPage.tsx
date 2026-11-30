import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { format, formatDistanceToNow } from 'date-fns';
import { Clock, Printer } from 'lucide-react';
import { Button } from '@/components/ui/index';
import { EmptyState } from '@/components/shared/EmptyState';
import { reportsApi } from '@/api/reports';
import type { SharedReportView } from '@/api/reports';
import logo from '@/assets/logo.png';
import { InsightsView } from '../InsightsView';
import { InsightsSkeleton } from '../InsightsSkeleton';
import { DATE_PRESET_OPTIONS } from '../../constants';
import styles from './Reports.module.css';

/** Public, read-only report view opened from a share link — no sign-in, no app chrome. */
export function SharedReportPage(): ReactElement {
  const { token = '' } = useParams();
  const [view, setView] = useState<SharedReportView | null>(null);
  const [error, setError] = useState<{ title: string; description: string } | null>(null);

  useEffect(() => {
    document.title = 'Shared report — Bet9ja';
    reportsApi
      .viewShared(token)
      .then((v) => {
        setView(v);
        document.title = `${v.report.name} — Bet9ja`;
      })
      .catch((err: unknown) => {
        const status = axios.isAxiosError(err) ? err.response?.status : undefined;
        setError(
          status === 410
            ? { title: 'This link has expired', description: 'Ask the person who shared it for a new link.' }
            : status === 429
              ? { title: 'Too many requests', description: 'Please wait a minute and refresh.' }
              : { title: 'Link not available', description: 'This report link is invalid or has been revoked.' },
        );
      });
  }, [token]);

  if (error) {
    return (
      <div className={styles.centered}>
        <EmptyState icon={<Clock size={28} />} title={error.title} description={error.description} />
      </div>
    );
  }

  const cfg = view?.report.config;
  const period = cfg
    ? cfg.datePreset === 'custom'
      ? `${cfg.dateFrom} → ${cfg.dateTo}`
      : DATE_PRESET_OPTIONS.find((o) => o.value === cfg.datePreset)?.label
    : '';

  return (
    <div className={styles.publicShell}>
      <header className={styles.publicHeader}>
        <div className={styles.publicBrand}>
          <img src={logo} alt="Bet9ja" className={styles.publicLogo} />
        </div>
        <div className={styles.actions}>
          {view?.share.expiresAt && (
            <span className={styles.publicNotice}>
              Link expires {formatDistanceToNow(new Date(view.share.expiresAt), { addSuffix: true })} ({format(new Date(view.share.expiresAt), 'MMM d, yyyy HH:mm')})
            </span>
          )}
          <Button variant="outline" size="sm" leftIcon={<Printer size={14} />} onClick={() => window.print()} disabled={!view}>
            Print / PDF
          </Button>
        </div>
      </header>
      <main className={styles.publicBody}>
        {!view ? (
          <InsightsSkeleton />
        ) : (
          <>
            <h1 className={styles.publicTitle}>{view.report.name}</h1>
            <p className={styles.publicSub}>
              {view.report.description ? `${view.report.description} · ` : ''}
              {period} · {new Date(view.data.range.from).toLocaleDateString()} – {new Date(new Date(view.data.range.to).getTime() - 1).toLocaleDateString()}
              {view.report.ownerName ? ` · shared by ${view.report.ownerName}` : ''}
            </p>
            <InsightsView data={view.data} sections={view.data.sections} />
            <p className={styles.publicFooter}>
              Live data as of {new Date(view.data.generatedAt).toLocaleString()} · Read-only shared view
            </p>
          </>
        )}
      </main>
    </div>
  );
}
