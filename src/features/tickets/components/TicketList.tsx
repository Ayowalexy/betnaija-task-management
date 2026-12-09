import { cn } from '@/lib/cn';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileSpreadsheet, Plus } from 'lucide-react';
import { ticketsApi } from '@/api/tickets';
import { useToast } from '@/hooks/useToast';
import { exportTicketsWorkbook } from '../exportTickets';
import { format } from 'date-fns';
import type { Ticket } from '@/types/index';
import { Button, Avatar, Tooltip, Pagination } from '@/components/ui/index';
import { DataTable } from '@/components/shared/DataTable';
import type { Column } from '@/components/shared/DataTable';
import { SLACountdown } from '@/components/shared/SLACountdown';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { useDepartment, useDepartments } from '@/queries/departments';
import { useUserDirectory } from '@/queries/users';
import { useAuthStore } from '@/store/authStore';
import { useTicketFilters } from '../hooks/useTicketFilters';
import type { TicketSortKey } from '../hooks/useTicketFilters';
import { TicketFilters } from './TicketFilters';
import type { AssigneeOption } from './TicketFilters';
import { TicketStatusBadge } from './TicketStatusBadge';
import { TicketPriorityBadge } from './TicketPriorityBadge';

const DEFAULT_AVATAR_COLOR = '#4F6EF7';

interface TicketListProps {
  title: string;
  /** The current page of tickets, already filtered and sorted by the server. */
  tickets: Ticket[];
  /** Total matching tickets across all pages (from the API). */
  total: number;
  pageSize: number;
  /** First load (nothing to show yet). */
  loading?: boolean;
  /** A new page/filter is loading while the previous results stay on screen. */
  refreshing?: boolean;
  error?: string | null;
  onRetry?: () => void;
  showDepartmentFilter?: boolean;
  showDepartmentColumn?: boolean;
  showAssigneeFilter?: boolean;
  /** When set (root admin), shows Export: every ticket matching these filters, not just this page. */
  exportQuery?: Parameters<typeof ticketsApi.exportAll>[0];
}

export function TicketList({
  title,
  tickets,
  total,
  pageSize,
  loading = false,
  refreshing = false,
  error = null,
  onRetry,
  showDepartmentFilter: showDepartmentFilterProp = true,
  showDepartmentColumn = true,
  showAssigneeFilter = true,
  exportQuery,
}: TicketListProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [exporting, setExporting] = useState(false);
  const currentUser = useAuthStore((s) => s.currentUser);
  // Only the super admin filters across departments; everyone else is already department-scoped.
  const isRootAdmin = currentUser?.role === 'root_admin';
  const showDepartmentFilter = showDepartmentFilterProp && isRootAdmin;
  const { filters, page, sortBy, sortOrder, setFilter, setPage, setSort, resetFilters } = useTicketFilters();
  const { data: deptPage } = useDepartments({ limit: 100 }, { enabled: showDepartmentFilter });
  const departments = useMemo(() => deptPage?.data ?? [], [deptPage]);

  // Assignee choices: everyone for the root admin, the department's own members for a head.
  const ownDeptId = isRootAdmin ? null : currentUser?.departmentId ?? null;
  const { data: directory } = useUserDirectory({ enabled: showAssigneeFilter });
  const { data: ownDept } = useDepartment(showAssigneeFilter && ownDeptId ? ownDeptId : undefined);
  const assignees = useMemo<AssigneeOption[]>(() => {
    if (!showAssigneeFilter || !directory) return [];
    if (ownDeptId && !ownDept) return [];
    const members = ownDept ? new Set(ownDept.memberIds) : null;
    const scoped = members ? directory.filter((u) => members.has(u.id)) : directory;
    return scoped.map((u) => ({ id: u.id, name: u.name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [showAssigneeFilter, directory, ownDeptId, ownDept]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Past the last page (e.g. a stale link after tickets were closed) — snap back into range.
  useEffect(() => {
    if (!loading && !refreshing && !error && page > totalPages) setPage(totalPages);
  }, [loading, refreshing, error, page, totalPages, setPage]);

  function handleSort(key: string) {
    const k = key as TicketSortKey;
    if (sortBy !== k) setSort(k, k === 'title' ? 'asc' : 'desc');
    else setSort(k, sortOrder === 'desc' ? 'asc' : 'desc');
  }

  const columns: Column<Ticket>[] = [
    {
      key: 'id',
      header: 'ID',
      width: '100px',
      render: (t) => (
        <span className="text-xs font-medium text-text-tertiary font-mono tracking-wide">#{t.id.slice(0, 8).toUpperCase()}</span>
      ),
    },
    {
      key: 'title',
      header: 'Title',
      sortable: true,
      render: (t) => {
        const truncated = t.title.length > 60 ? `${t.title.slice(0, 60)}…` : t.title;
        return t.title.length > 60 ? (
          <Tooltip content={t.title}>
            <span className="text-sm font-medium text-text-primary overflow-hidden line-clamp-1">{truncated}</span>
          </Tooltip>
        ) : (
          <span className="text-sm font-medium text-text-primary overflow-hidden line-clamp-1">{t.title}</span>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      width: '130px',
      sortable: true,
      render: (t) => <TicketStatusBadge status={t.status} ticketId={t.id} readOnly />,
    },
    {
      key: 'priority',
      header: 'Priority',
      width: '100px',
      sortable: true,
      render: (t) => <TicketPriorityBadge priority={t.priority} confirmed={t.priorityConfirmed !== false} />,
    },
    ...(showDepartmentColumn
      ? [{
          key: 'department',
          header: 'Department',
          width: '130px',
          render: (t: Ticket) => (
            <span className="text-sm text-text-secondary">{t.departmentName ?? '—'}</span>
          ),
        }]
      : []),
    {
      key: 'assignee',
      header: 'Assignee',
      width: '160px',
      render: (t) =>
        t.assigneeName ? (
          <div className="flex items-center gap-2 text-sm text-text-secondary">
            <Avatar
              initials={t.assigneeInitials ?? t.assigneeName.slice(0, 2).toUpperCase()}
              color={t.assigneeColor ?? DEFAULT_AVATAR_COLOR}
              size="xs"
              name={t.assigneeName}
            />
            <span>{t.assigneeName}</span>
          </div>
        ) : (
          <span className="text-sm text-text-disabled italic">Unassigned</span>
        ),
    },
    {
      key: 'sla',
      header: 'SLA',
      width: '110px',
      render: (t) =>
        t.slaResolutionDeadline ? (
          <SLACountdown deadline={t.slaResolutionDeadline} createdAt={t.createdAt} variant="pill" />
        ) : null,
    },
    {
      key: 'createdAt',
      header: 'Created',
      width: '100px',
      sortable: true,
      render: (t) => (
        <span className="text-xs text-text-tertiary whitespace-nowrap">{format(new Date(t.createdAt), 'MMM d, yyyy')}</span>
      ),
    },
  ];

  async function handleExport() {
    if (!exportQuery) return;
    setExporting(true);
    try {
      const result = await ticketsApi.exportAll(exportQuery);
      const names = (ids: string[], list: { id: string; name: string }[]) => ids.map((id) => list.find((x) => x.id === id)?.name ?? id).join(', ');
      const words = (v: string[]) => v.map((s) => s.replace(/_/g, ' ')).join(', ');
      const summary: [string, string][] = [
        ['Search', filters.search.trim()],
        ['Departments', names(filters.departmentIds, departments)],
        ['Statuses', words(filters.statuses)],
        ['Priorities', words(filters.priorities)],
        ['Assignee', filters.assigneeId ? names([filters.assigneeId], assignees.map((a) => ({ id: a.id, name: a.name }))) : ''],
        ['Created from', filters.dateFrom ?? ''],
        ['Created to', filters.dateTo ?? ''],
        ['SLA due from', filters.slaBreachedFrom ?? ''],
        ['SLA due to', filters.slaBreachedTo ?? ''],
        ['Sorted by', `${sortBy} (${sortOrder})`],
      ];
      await exportTicketsWorkbook(result, summary.filter(([, v]) => v));
      toast({
        type: result.truncated ? 'warning' : 'success',
        message: result.truncated
          ? `Exported the first ${result.rows.length.toLocaleString()} of ${result.total.toLocaleString()} tickets. Narrow the filters to get the rest.`
          : `Exported ${result.rows.length.toLocaleString()} ticket${result.rows.length === 1 ? '' : 's'}.`,
      });
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Could not export the tickets.' });
    } finally {
      setExporting(false);
    }
  }

  return (
    <PageWrapper
      title={title}
      actions={
        <div className="flex flex-wrap gap-2">
          {exportQuery && (
            <Button
              variant="outline"
              leftIcon={<FileSpreadsheet size={16} />}
              onClick={() => void handleExport()}
              loading={exporting}
              disabled={loading || !!error || total === 0}
              title={total === 0 ? 'No tickets match these filters' : `Download all ${total.toLocaleString()} matching tickets as Excel`}
            >
              Export
            </Button>
          )}
          <Button leftIcon={<Plus size={16} />} onClick={() => navigate('/tickets/new')}>
            New Ticket
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <TicketFilters
          filters={filters}
          onFilterChange={setFilter}
          onReset={resetFilters}
          departments={departments}
          users={assignees}
          showDepartmentFilter={showDepartmentFilter}
          showAssigneeFilter={showAssigneeFilter}
        />
        {error ? (
          <EmptyState
            title="Error loading tickets"
            description={error}
            action={onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
          />
        ) : (
          <>
            <p className="m-0 text-sm text-text-secondary">
              {loading ? 'Loading tickets…' : `${total.toLocaleString()} ticket${total !== 1 ? 's' : ''} found`}
            </p>
            <div className={cn('transition-opacity', refreshing && 'opacity-60')} aria-busy={refreshing}>
              <DataTable
                columns={columns}
                data={tickets}
                keyExtractor={(t) => t.id}
                onRowClick={(t) => navigate(`/tickets/${t.id}`)}
                loading={loading}
                pageSize={pageSize}
                serverSort={{ key: sortBy, dir: sortOrder, onSort: handleSort }}
                stickyHeader
                emptyState={
                  <EmptyState
                    title="No tickets found"
                    description="Try adjusting your filters or create a new ticket."
                  />
                }
              />
            </div>
            <Pagination
              page={Math.min(page, totalPages)}
              totalPages={totalPages}
              totalItems={total}
              pageSize={pageSize}
              onPageChange={setPage}
              label="Ticket pages"
            />
          </>
        )}
      </div>
    </PageWrapper>
  );
}
