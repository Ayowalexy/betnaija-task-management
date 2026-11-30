import { format, parseISO } from 'date-fns';

export function fmtNumber(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  return new Intl.NumberFormat().format(v);
}

export function fmtPct(v: number | null | undefined): string {
  return v === null || v === undefined ? '—' : `${v.toFixed(1)}%`;
}

export function fmtHours(v: number | null | undefined): string {
  if (v === null || v === undefined) return '—';
  if (v < 1) return `${Math.round(v * 60)}m`;
  if (v < 48) return `${v.toFixed(1)}h`;
  return `${(v / 24).toFixed(1)}d`;
}

export function fmtMoney(v: number | null | undefined, currency = 'NGN'): string {
  if (v === null || v === undefined) return '—';
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(v);
  } catch {
    return `${currency} ${fmtNumber(Math.round(v))}`;
  }
}

/** % change vs previous period; null when there's no baseline to compare against. */
export function deltaPct(current: number | null | undefined, previous: number | null | undefined): number | null {
  if (current === null || current === undefined || previous === null || previous === undefined) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

export function bucketLabel(bucket: string, granularity: 'day' | 'week' | 'month'): string {
  const d = parseISO(bucket);
  if (granularity === 'month') return format(d, 'MMM yyyy');
  if (granularity === 'week') return `Wk of ${format(d, 'MMM d')}`;
  return format(d, 'MMM d');
}

export function humanize(value: string): string {
  return value.replace(/[_.]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
