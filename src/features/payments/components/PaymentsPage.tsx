import { cn } from '@/lib/cn';
import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Search, ExternalLink } from 'lucide-react';
import { format } from 'date-fns';
import type { Payment, PaymentStatus } from '../../../types/index';
import { PAYMENTS } from '../../../mocks/payments';
import { getUserById } from '../../../mocks/users';
import { PageWrapper } from '../../../components/layout/PageWrapper';
import { DataTable } from '../../../components/shared/DataTable';
import type { Column } from '../../../components/shared/DataTable';
import { EmptyState } from '../../../components/shared/EmptyState';
import { PaymentStatusBadge } from './PaymentStatusBadge';

type TabFilter = PaymentStatus | 'all';

const METHOD_LABELS: Record<string, string> = {
  bank_transfer: 'Bank Transfer',
  paystack: 'Paystack',
  cash: 'Cash',
};

function formatAmount(amount: number, currency: string): string {
  const symbol = currency === 'NGN' ? '₦' : currency;
  return `${symbol} ${amount.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function PaymentsPage() {
  const [activeTab, setActiveTab] = useState<TabFilter>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    let data = PAYMENTS;
    if (activeTab !== 'all') data = data.filter((p) => p.status === activeTab);
    if (search.trim()) {
      const q = search.toLowerCase();
      data = data.filter(
        (p) => p.reference.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
      );
    }
    return data;
  }, [activeTab, search]);

  const tabs: { key: TabFilter; label: string }[] = [
    { key: 'all', label: `All (${PAYMENTS.length})` },
    { key: 'pending', label: `Pending (${PAYMENTS.filter((p) => p.status === 'pending').length})` },
    { key: 'completed', label: `Completed (${PAYMENTS.filter((p) => p.status === 'completed').length})` },
    { key: 'failed', label: `Failed (${PAYMENTS.filter((p) => p.status === 'failed').length})` },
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
      render: (p) => {
        const user = getUserById(p.initiatedBy);
        return <span className="text-sm">{user?.name ?? '—'}</span>;
      },
    },
    {
      key: 'initiatedAt',
      header: 'Initiated At',
      render: (p) => <span className="text-xs text-text-secondary">{format(new Date(p.initiatedAt), 'MMM d, yyyy HH:mm')}</span>,
      sortable: true,
    },
    {
      key: 'ticket',
      header: 'Linked Ticket',
      render: (p) =>
        p.ticketId ? (
          <Link to={`/tickets/${p.ticketId}`} className="inline-flex items-center gap-1 py-0.5 px-2 bg-primary-subtle text-primary rounded-full text-xs font-medium no-underline transition-colors duration-100 ease-ui hover:bg-primary-100">
            {p.ticketId} <ExternalLink size={10} />
          </Link>
        ) : (
          <span className="text-text-disabled">—</span>
        ),
    },
  ];

  return (
    <PageWrapper title="Payments" subtitle="Track all initiated payments">
      <div className="flex gap-1 bg-bg-subtle p-1 rounded-md mb-4">
        {tabs.map((t) => (
          <button
            key={t.key}
            className={cn('py-2 px-3 border-0 bg-transparent text-text-secondary text-sm font-medium rounded-sm cursor-pointer transition-all duration-100 ease-ui whitespace-nowrap', activeTab === t.key && 'bg-bg-elevated text-text-primary shadow-(--shadow-xs)')}
            onClick={() => setActiveTab(t.key)}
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

      <DataTable
        columns={columns}
        data={filtered}
        keyExtractor={(p) => p.id}
        pageSize={8}
        emptyState={<EmptyState title="No payments found" description="No payments match your current filters." />}
      />
    </PageWrapper>
  );
}
