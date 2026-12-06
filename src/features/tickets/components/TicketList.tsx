import { cn } from '@/lib/cn';
import { useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { format } from 'date-fns';
import type { Ticket } from '@/types/index';
import { Button, Avatar, Tooltip, Pagination } from '@/components/ui/index';
import { DataTable } from '@/components/shared/DataTable';
import type { Column } from '@/components/shared/DataTable';
import { SLACountdown } from '@/components/shared/SLACountdown';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { DEPARTMENTS, getDeptById } from '@/mocks/departments';
import { getUserById } from '@/mocks/users';
import { useAuthStore } from '@/store/authStore';
import { useUserStore } from '@/store/userStore';
import { slaDeadline } from '@/services/tickets';
import { useTicketFilters } from '../hooks/useTicketFilters';
import type { TicketSortKey } from '../hooks/useTicketFilters';
import { TicketFilters } from './TicketFilters';
import type { AssigneeOption } from './TicketFilters';
import { TicketStatusBadge } from './TicketStatusBadge';
import { TicketPriorityBadge } from './TicketPriorityBadge';

interface TicketListProps {
  title: string;
  /** The current page of tickets, already filtered and sorted (services/tickets queryTickets). */
  tickets: Ticket[];
  /** Total matching tickets across all pages. */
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
}: TicketListProps) {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.currentUser);
  // Only the super admin filters across departments; everyone else is already department-scoped.
  const isRootAdmin = currentUser?.role === 'root_admin';
  const showDepartmentFilter = showDepartmentFilterProp && isRootAdmin;
  const { filters, page, sortBy, sortOrder, setFilter, setPage, setSort, resetFilters } = useTicketFilters();
  const departments = showDepartmentFilter ? DEPARTMENTS : [];

  // Assignee choices: everyone for the root admin, the department's own members for a head.
  const ownDeptId = isRootAdmin ? null : currentUser?.departmentId ?? null;
  const directory = useUserStore((s) => s.users);
  const assignees = useMemo<AssigneeOption[]>(() => {
    if (!showAssigneeFilter) return [];
    const ownDept = ownDeptId ? getDeptById(ownDeptId) : null;
    if (ownDeptId && !ownDept) return [];
    const members = ownDept ? new Set([...ownDept.memberIds, ownDept.headId]) : null;
    const active = directory.filter((u) => u.status !== 'removed' && u.role !== 'analyst');
    const scoped = members ? active.filter((u) => members.has(u.id)) : active;
    return scoped.map((u) => ({ id: u.id, name: u.name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [showAssigneeFilter, directory, ownDeptId]);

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
      render: (t) => <TicketPriorityBadge priority={t.priority} />,
    },
    ...(showDepartmentColumn
      ? [{
          key: 'department',
          header: 'Department',
          width: '130px',
          render: (t: Ticket) => (
            <span className="text-sm text-text-secondary">{getDeptById(t.departmentId)?.name ?? '—'}</span>
          ),
        }]
      : []),
    {
      key: 'assignee',
      header: 'Assignee',
      width: '160px',
      render: (t) => {
        const user = t.assigneeId ? getUserById(t.assigneeId) : null;
        return user ? (
          <div className="flex items-center gap-2 text-sm text-text-secondary">
            <Avatar initials={user.avatarInitials} color={user.avatarColor} size="xs" name={user.name} />
            <span>{user.name}</span>
          </div>
        ) : (
          <span className="text-sm text-text-disabled italic">Unassigned</span>
        );
      },
    },
    {
      key: 'sla',
      header: 'SLA',
      width: '110px',
      render: (t) => {
        const deadline = slaDeadline(t);
        return deadline !== null ? (
          <SLACountdown deadline={new Date(deadline).toISOString()} createdAt={t.createdAt} variant="pill" />
        ) : null;
      },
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

  return (
    <PageWrapper
      title={title}
      actions={
        <Button leftIcon={<Plus size={16} />} onClick={() => navigate('/tickets/new')}>
          New Ticket
        </Button>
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
