import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import type { UtilityRequest, UtilityRequestStatus } from '@/types/index.js';
import { Button, Badge, Pagination, Tabs } from '@/components/ui/index.js';
import { DataTable } from '@/components/shared/DataTable.js';
import type { Column } from '@/components/shared/DataTable.js';
import { EmptyState } from '@/components/shared/EmptyState.js';
import { PageWrapper } from '@/components/layout/PageWrapper.js';
import { useDepartmentStore } from '@/store/departmentStore';
import { getUserById } from '@/mocks/users';
import { useUtilityStore } from '@/store/utilityStore';
import { cn } from '@/lib/cn';
import { useUtilityRequestFilters } from '../hooks/useUtilityRequestFilters.js';
import type { UtilityRequestStatusTab } from '../hooks/useUtilityRequestFilters.js';
import { UtilityRequestFilters } from './UtilityRequestFilters.js';
import { STATUS_LABELS, getUtilityRequestStatusVariant, hhmm } from '../types.js';

const STATUS_TABS: UtilityRequestStatus[] = ['pending', 'approved', 'rejected', 'completed', 'cancelled'];

/** Exact per-status totals (and their sum) for the status tabs. */
export interface UtilityRequestStatusCounts {
  total: number;
  counts: Record<UtilityRequestStatus, number>;
}

interface UtilityRequestListProps {
  title: string;
  /** The current page of requests, already filtered. */
  requests: UtilityRequest[];
  /** Total matching the filters and status tab (all pages). */
  total: number;
  /** Exact per-status totals for the filters (status ignored), for the tabs. */
  counts: UtilityRequestStatusCounts | null;
  /** First load: nothing to show yet. */
  loading?: boolean;
  /** A background refetch / page change while the previous page stays on screen. */
  fetching?: boolean;
  error?: string | null;
  onRetry?: () => void;
  showDepartmentFilter?: boolean;
  pageSize: number;
}

export function UtilityRequestList({
  title,
  requests,
  total,
  counts,
  loading = false,
  fetching = false,
  error = null,
  onRetry,
  showDepartmentFilter = true,
  pageSize,
}: UtilityRequestListProps) {
  const navigate = useNavigate();
  const { filters, status, page, setFilter, setStatus, setPage, resetFilters } = useUtilityRequestFilters();
  const departments = useDepartmentStore((s) => s.departments);
  const utilities = useUtilityStore((s) => s.utilities);
  const utilityName = (id: string) => utilities.find((u) => u.id === id)?.name;
  const optionName = (utilityId: string, optionId: string) =>
    utilities.find((u) => u.id === utilityId)?.options.find((o) => o.id === optionId)?.name;

  const columns: Column<UtilityRequest>[] = [
    {
      key: 'id',
      header: 'ID',
      width: '80px',
      render: (r) => <span className="text-xs font-medium text-text-tertiary font-mono tracking-wide" title={r.id}>#{r.id.toUpperCase()}</span>,
    },
    {
      key: 'utility',
      header: 'Utility',
      render: (r) => (
        <span className="flex flex-col gap-px">
          <span className="text-sm font-medium text-text-primary">{utilityName(r.utilityId) ?? r.utilityId}</span>
          {optionName(r.utilityId, r.utilityOptionId) && (
            <span className="text-xs text-text-tertiary">{optionName(r.utilityId, r.utilityOptionId)}</span>
          )}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      width: '120px',
      render: (r) => (
        <Badge variant={getUtilityRequestStatusVariant(r.status)} size="sm" dot>
          {STATUS_LABELS[r.status]}
        </Badge>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      width: '130px',
      render: (r) => <span className="text-sm text-text-secondary">{departments.find((d) => d.id === r.departmentId)?.name ?? r.departmentId}</span>,
    },
    {
      key: 'requestor',
      header: 'Requestor',
      width: '160px',
      render: (r) => <span className="text-sm text-text-secondary">{getUserById(r.requestorId)?.name ?? r.requestorId}</span>,
    },
    {
      key: 'date',
      header: 'Date',
      width: '160px',
      render: (r) => (
        <span className="text-xs text-text-tertiary whitespace-nowrap">
          {format(parseISO(r.date), 'MMM d, yyyy')} · {hhmm(r.startTime)}–{hhmm(r.endTime)}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Requested',
      width: '100px',
      render: (r) => (
        <span className="text-xs text-text-tertiary whitespace-nowrap">{format(new Date(r.createdAt), 'MMM d, yyyy')}</span>
      ),
    },
  ];

  const tabs = [
    { id: 'all', label: 'All', count: counts?.total },
    ...STATUS_TABS.map((s) => ({ id: s, label: STATUS_LABELS[s], count: counts?.counts[s] })),
  ];
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <PageWrapper
      title={title}
      actions={
        <Button leftIcon={<Plus size={16} />} onClick={() => navigate('/utility-requests/new')}>
          New Request
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <Tabs tabs={tabs} activeTab={status} onChange={(id) => setStatus(id as UtilityRequestStatusTab)} />
        <UtilityRequestFilters
          filters={filters}
          onFilterChange={setFilter}
          onReset={resetFilters}
          departments={showDepartmentFilter ? departments : []}
          utilities={utilities}
        />
        {error ? (
          <div className="rounded-md border border-error-border bg-error-bg py-3 px-4 text-sm text-error-text" role="alert">
            {error}{' '}
            {onRetry && (
              <button type="button" className="border-0 bg-transparent p-0 font-medium underline cursor-pointer text-error-text" onClick={onRetry}>Retry</button>
            )}
          </div>
        ) : (
          <p className="m-0 text-xs text-text-tertiary">{loading ? 'Loading…' : `${total} request${total !== 1 ? 's' : ''} found`}</p>
        )}
        <div className={cn('transition-opacity', fetching && 'opacity-60')} aria-busy={loading || fetching}>
          <DataTable
            columns={columns}
            data={requests}
            keyExtractor={(r) => r.id}
            onRowClick={(r) => navigate(`/utility-requests/${r.id}`)}
            loading={loading && requests.length === 0}
            pageSize={pageSize}
            stickyHeader
            emptyState={
              <EmptyState
                title="No utility requests found"
                description="Try adjusting your filters or create a new request."
              />
            }
          />
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            totalItems={total}
            pageSize={pageSize}
            label="Utility request pages"
          />
        </div>
      </div>
    </PageWrapper>
  );
}
