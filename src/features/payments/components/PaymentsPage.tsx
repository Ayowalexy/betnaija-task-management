import { cn } from '@/lib/cn';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';
import type { Payment, PaymentStatus } from '@/types/index';
import type { PaymentCounts } from '@/api/payments';
import { useCompletePayment, useFailPayment, usePayments } from '@/queries/payments';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import { useDebounce } from '@/hooks/useDebounce';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/index';
import { DataTable } from '@/components/shared/DataTable';
import type { Column } from '@/components/shared/DataTable';
import { EmptyState } from '@/components/shared/EmptyState';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PaymentStatusBadge } from './PaymentStatusBadge';

type TabFilter = PaymentStatus | 'all';
const TAB_FILTERS: TabFilter[] = ['all', 'pending', 'completed', 'failed'];
const PAGE_SIZE = 10;
const NO_COUNTS: PaymentCounts = { all: 0, pending: 0, completed: 0, failed: 0 };

const METHOD_LABELS: Record<string, string> = {
  bank_transfer: 'Bank Transfer',
  paystack: 'Paystack',
  cash: 'Cash',
};

const ACTION_BTN =
  'cursor-pointer rounded-sm border px-2 py-0.5 text-xs font-medium transition-colors duration-100 ease-ui';

function formatAmount(amount: number, currency: string): string {
  const symbol = currency === 'NGN' ? '₦' : currency;
  return `${symbol} ${amount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function PaymentsPage() {
  const { toast } = useToast();
  const isRootAdmin = useAuthStore((s) => s.currentUser?.role === 'root_admin');
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const activeTab: TabFilter = rawTab && TAB_FILTERS.includes(rawTab as TabFilter) ? (rawTab as TabFilter) : 'all';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const debouncedSearch = useDebounce(search.trim(), 300);

  const [confirm, setConfirm] = useState<{ kind: 'complete' | 'fail'; payment: Payment } | null>(null);
  const completePayment = useCompletePayment();
  const failPayment = useFailPayment();
  const busy = completePayment.isPending || failPayment.isPending;

  function updateParams(next: { tab?: TabFilter; page?: number; q?: string }): void {
    setSearchParams((prev) => {
      const params = new URLSearchParams(prev);
      if (next.tab) params.set('tab', next.tab);
      if (next.q !== undefined) {
        if (next.q) params.set('q', next.q);
        else params.delete('q');
      }
      params.set('page', String(next.page ?? 1));
      return params;
    }, { replace: next.q !== undefined });
  }

  // Keep the URL in sync with the (debounced) search box; a new search starts at page 1.
  useEffect(() => {
    if ((searchParams.get('q') ?? '') !== debouncedSearch) updateParams({ q: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const q = searchParams.get('q') ?? '';
  const params = useMemo(
    () => ({ page, limit: PAGE_SIZE, status: activeTab === 'all' ? undefined : activeTab, search: q || undefined }),
    [page, activeTab, q],
  );
  const { data, isPending, isFetching, isError, error, refetch } = usePayments(params);
  const payments = data?.data ?? [];
  const total = data?.total ?? 0;
  const counts = data?.counts ?? NO_COUNTS;

  async function runConfirmed(): Promise<void> {
    if (!confirm) return;
    try {
      // The mutation refreshes the list, the counts and the linked ticket.
      if (confirm.kind === 'complete') await completePayment.mutateAsync(confirm.payment.id);
      else await failPayment.mutateAsync(confirm.payment.id);
      toast({ type: 'success', message: confirm.kind === 'complete' ? 'Payment marked as completed' : 'Payment marked as failed' });
      setConfirm(null);
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update payment' });
    }
  }

  // Counts appear once loaded (never a misleading 0 while the first request is in flight).
  const withCount = (label: string, n: number) => (data ? `${label} (${n})` : label);
  const tabs: { key: TabFilter; label: string }[] = [
    { key: 'all', label: withCount('All', counts.all) },
    { key: 'pending', label: withCount('Pending', counts.pending) },
    { key: 'completed', label: withCount('Completed', counts.completed) },
    { key: 'failed', label: withCount('Failed', counts.failed) },
  ];

  const columns: Column<Payment>[] = [
    {
      key: 'reference',
      header: 'Reference',
      render: (p) => <span className="font-mono text-xs text-text-secondary">{p.reference}</span>,
    },
    {
      key: 'description',
      header: 'Description',
      render: (p) => <span className="text-sm text-text-primary">{p.description}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (p) => <span className="font-mono text-sm font-medium text-text-primary">{formatAmount(p.amount, p.currency)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (p) => <PaymentStatusBadge status={p.status} />,
    },
    {
      key: 'method',
      header: 'Method',
      render: (p) => <span className="text-sm">{METHOD_LABELS[p.method] ?? p.method}</span>,
    },
    {
      key: 'initiatedBy',
      header: 'Initiated By',
      render: (p) => <span className="text-sm">{p.initiatedByName ?? '—'}</span>,
    },
    {
      key: 'initiatedAt',
      header: 'Initiated At',
      render: (p) => <span className="text-xs text-text-secondary">{format(new Date(p.initiatedAt), 'MMM d, yyyy HH:mm')}</span>,
    },
    {
      key: 'ticket',
      header: 'Linked Ticket',
      render: (p) =>
        p.ticketId ? (
          <Link to={`/tickets/${p.ticketId}`} className="inline-flex max-w-56 items-center gap-1 py-0.5 px-2 bg-primary-subtle text-primary rounded-full text-xs font-medium no-underline transition-colors duration-100 ease-ui hover:bg-primary-100">
            <span className="truncate">{p.ticketTitle ?? p.ticketId.slice(0, 8).toUpperCase()}</span> <ExternalLink size={10} className="shrink-0" />
          </Link>
        ) : (
          <span className="text-text-disabled">—</span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (p) =>
        p.status === 'pending' ? (
          <div className="flex gap-1">
            <button
              type="button"
              className={cn(ACTION_BTN, 'border-border-default bg-bg-subtle text-text-primary hover:bg-bg-muted')}
              onClick={() => setConfirm({ kind: 'complete', payment: p })}
            >
              Complete
            </button>
            {isRootAdmin && (
              <button
                type="button"
                className={cn(ACTION_BTN, 'border-error bg-transparent text-error hover:bg-error-bg')}
                onClick={() => setConfirm({ kind: 'fail', payment: p })}
              >
                Fail
              </button>
            )}
          </div>
        ) : null,
    },
  ];

  return (
    <PageWrapper title="Payments" subtitle="Track all initiated payments">
      <div className="flex gap-1 bg-bg-subtle p-1 rounded-md mb-4">
        {tabs.map((t) => (
          <button
            key={t.key}
            className={cn('py-2 px-3 border-0 bg-transparent text-text-secondary text-sm font-medium rounded-sm cursor-pointer transition-all duration-100 ease-ui whitespace-nowrap', activeTab === t.key && 'bg-bg-elevated text-text-primary shadow-(--shadow-xs)')}
            onClick={() => updateParams({ tab: t.key })}
            type="button"
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3 flex-wrap mb-4">
        <div className="relative flex-1 min-w-50 max-w-90">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-tertiary pointer-events-none" />
          <input
            className="w-full border border-border-default rounded-md bg-bg-elevated text-text-primary text-sm outline-none box-border focus:border-border-focus focus:shadow-(--shadow-focus) pt-2 pr-3 pb-2 pl-[calc(var(--space-3)_+_20px)]"
            type="search"
            placeholder="Search by reference or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {isError && !data ? (
        <EmptyState
          title="Couldn't load payments"
          description={error.message || 'Failed to load payments'}
          action={<Button variant="secondary" onClick={() => void refetch()}>Try again</Button>}
        />
      ) : (
        <div className={cn('transition-opacity', isFetching && !isPending && 'opacity-60')}>
          <DataTable
            columns={columns}
            data={payments}
            keyExtractor={(p) => p.id}
            loading={isPending}
            serverPagination={{ page, pageSize: PAGE_SIZE, totalItems: total, onPageChange: (p) => updateParams({ page: p }) }}
            emptyState={<EmptyState title="No payments found" description="No payments match your current filters." />}
          />
        </div>
      )}

      {confirm && (
        <ConfirmDialog
          isOpen
          onClose={() => !busy && setConfirm(null)}
          loading={busy}
          onConfirm={() => void runConfirmed()}
          title={confirm.kind === 'complete' ? 'Mark payment as completed?' : 'Mark payment as failed?'}
          description={
            confirm.kind === 'complete'
              ? `Confirm that ${formatAmount(confirm.payment.amount, confirm.payment.currency)} (ref ${confirm.payment.reference}) has actually been paid. This is recorded in the audit log.`
              : `Payment ${confirm.payment.reference} will be marked as failed. A new payment will need to be initiated from the ticket.`
          }
          confirmLabel={confirm.kind === 'complete' ? 'Mark completed' : 'Mark failed'}
          danger={confirm.kind === 'fail'}
        />
      )}
    </PageWrapper>
  );
}
