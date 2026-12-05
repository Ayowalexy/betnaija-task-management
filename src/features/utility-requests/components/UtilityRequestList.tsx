import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import type { UtilityRequest, Department, Utility, UtilityRequestStatus } from '@/types/index.js';
import type { UtilityRequestStatusCounts } from '@/api/utility-requests.js';
import { Button, Badge, Pagination, Tabs } from '@/components/ui/index.js';
import { DataTable } from '@/components/shared/DataTable.js';
import type { Column } from '@/components/shared/DataTable.js';
import { EmptyState } from '@/components/shared/EmptyState.js';
import { PageWrapper } from '@/components/layout/PageWrapper.js';
import { departmentsApi } from '@/api/departments.js';
import { utilitiesApi } from '@/api/utilities.js';
import { cn } from '@/lib/cn';
import { useUtilityRequestFilters } from '../hooks/useUtilityRequestFilters.js';
import type { UtilityRequestStatusTab } from '../hooks/useUtilityRequestFilters.js';
import { UtilityRequestFilters } from './UtilityRequestFilters.js';
import { STATUS_LABELS, getUtilityRequestStatusVariant, hhmm } from '../types.js';

const STATUS_TABS: UtilityRequestStatus[] = ['pending', 'approved', 'rejected', 'completed', 'cancelled'];

interface UtilityRequestListProps {
  title: string;
  /** The current page of requests, already filtered server-side. */
  requests: UtilityRequest[];
  /** Total matching the filters and status tab (all pages). */
  total: number;
  /** Exact per-status totals for the filters (status ignored), for the tabs. */
  counts: UtilityRequestStatusCounts | null;
  loading?: boolean;
  error?: string | null;
  showDepartmentFilter?: boolean;
  pageSize: number;
}

export function UtilityRequestList({
  title,
  requests,
  total,
  counts,
  loading = false,
  error = null,
  showDepartmentFilter = true,
  pageSize,
}: UtilityRequestListProps) {
  const navigate = useNavigate();
  const { filters, status, page, setFilter, setStatus, setPage, resetFilters } = useUtilityRequestFilters();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [utilities, setUtilities] = useState<Utility[]>([]);

  useEffect(() => {
    utilitiesApi.list().then((res) => setUtilities(res.data)).catch(() => {});
    if (showDepartmentFilter) {
      departmentsApi.list({ limit: 100 }).then((res) => setDepartments(res.data)).catch(() => {});
    }
  }, [showDepartmentFilter]);

  const columns: Column<UtilityRequest>[] = [
    {
      key: 'id',
      header: 'ID',
      width: '80px',
      render: (r) => <span className="text-xs font-medium text-text-tertiary font-mono tracking-wide" title={r.id}>#{r.id.slice(0, 8).toUpperCase()}</span>,
    },
    {
      key: 'utility',
      header: 'Utility',
      render: (r) => (
        <span className="flex flex-col gap-px">
          <span className="text-sm font-medium text-text-primary">{r.utilityName ?? r.utilityId}</span>
          {r.utilityOptionName && <span className="text-xs text-text-tertiary">{r.utilityOptionName}</span>}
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
      render: (r) => <span className="text-sm text-text-secondary">{r.departmentName ?? r.departmentId}</span>,
    },
    {
      key: 'requestor',
      header: 'Requestor',
      width: '160px',
      render: (r) => <span className="text-sm text-text-secondary">{r.requestorName ?? r.requestorId}</span>,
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
          <div className="rounded-md border border-error-border bg-error-bg py-3 px-4 text-sm text-error-text" role="alert">{error}</div>
        ) : (
          <p className="m-0 text-xs text-text-tertiary">{loading ? 'Loading…' : `${total} request${total !== 1 ? 's' : ''} found`}</p>
        )}
        <div className={cn(loading && requests.length > 0 && 'opacity-60 transition-opacity')}>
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
