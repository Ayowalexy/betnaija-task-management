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
              ? { title: 'Too many requests', description: 'Please wait a moment and refresh the page.' }
              : { title: 'Link not available', description: 'This report link is invalid or has been revoked.' },
        );
      });
  }, [token]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-bg-base">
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
    <div className="min-h-screen bg-bg-base">
      <header className="flex items-center justify-between gap-4 flex-wrap py-4 px-8 bg-bg-elevated border-b border-b-border-default [@media(max-width:640px)]:pl-4 [@media(max-width:640px)]:pr-4">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Bet9ja" className="h-7" />
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          {view?.share.expiresAt && (
            <span className="text-xs text-text-secondary">
              Link expires {formatDistanceToNow(new Date(view.share.expiresAt), { addSuffix: true })} ({format(new Date(view.share.expiresAt), 'MMM d, yyyy HH:mm')})
            </span>
          )}
          <Button variant="outline" size="sm" leftIcon={<Printer size={14} />} onClick={() => window.print()} disabled={!view}>
            Print / PDF
          </Button>
        </div>
      </header>
      <main className="max-w-320 my-0 mx-auto [@media(max-width:640px)]:pl-4 [@media(max-width:640px)]:pr-4 pt-6 pb-12 px-8">
        {!view ? (
          <InsightsSkeleton />
        ) : (
          <>
            <h1 className="m-0 text-2xl font-bold text-text-primary">{view.report.name}</h1>
            <p className="text-sm text-text-secondary mt-1 mb-4">
              {view.report.description ? `${view.report.description} · ` : ''}
              {period} · {new Date(view.data.range.from).toLocaleDateString()} – {new Date(new Date(view.data.range.to).getTime() - 1).toLocaleDateString()}
              {view.report.ownerName ? ` · shared by ${view.report.ownerName}` : ''}
            </p>
            <InsightsView data={view.data} sections={view.data.sections} />
            <p className="text-xs text-text-tertiary text-center mt-8">
              Live data as of {new Date(view.data.generatedAt).toLocaleString()} · Read-only shared view
            </p>
          </>
        )}
      </main>
    </div>
  );
}
