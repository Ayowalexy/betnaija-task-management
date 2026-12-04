import { useMemo } from 'react';
import type { ReactElement } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';

const PAGE_BTN_CLASS =
  'inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md border border-border-default bg-card-bg px-2 py-0 font-sans text-xs font-medium text-text-primary transition-colors duration-100 ease-ui enabled:hover:border-border-strong enabled:hover:bg-bg-subtle disabled:cursor-not-allowed disabled:opacity-40';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** When given, shows "Showing a–b of n". */
  totalItems?: number;
  pageSize?: number;
  /** Accessible name for the navigation landmark. */
  label?: string;
  className?: string;
}

/** Page controls matching the DataTable footer; renders nothing for a single page. */
export function Pagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  pageSize,
  label = 'Pagination',
  className,
}: PaginationProps): ReactElement | null {
  const pages = useMemo((): (number | 'dots')[] => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const result: (number | 'dots')[] = [1];
    if (page > 3) result.push('dots');
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) result.push(i);
    if (page < totalPages - 2) result.push('dots');
    result.push(totalPages);
    return result;
  }, [totalPages, page]);

  if (totalPages <= 1) return null;

  const summary =
    totalItems !== undefined && pageSize
      ? `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, totalItems)} of ${totalItems}`
      : `Page ${page} of ${totalPages}`;

  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-4 pt-4', className)} role="navigation" aria-label={label}>
      <span className="whitespace-nowrap text-xs text-text-secondary">{summary}</span>
      <div className="flex items-center gap-1">
        <button type="button" className={PAGE_BTN_CLASS} onClick={() => onPageChange(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft size={14} />
        </button>
        {pages.map((p, i) =>
          p === 'dots' ? (
            <span key={`dots-${i}`} className="inline-flex items-center px-1 text-xs text-text-tertiary">…</span>
          ) : (
            <button
              key={p}
              type="button"
              className={cn(PAGE_BTN_CLASS, p === page && 'border-primary bg-primary text-primary-text')}
              onClick={() => onPageChange(p)}
              aria-label={`Page ${p}`}
              aria-current={p === page ? 'page' : undefined}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" className={PAGE_BTN_CLASS} onClick={() => onPageChange(page + 1)} disabled={page >= totalPages} aria-label="Next page">
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}
