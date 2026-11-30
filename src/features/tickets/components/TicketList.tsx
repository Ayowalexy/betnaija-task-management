import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { format } from 'date-fns';
import type { Ticket } from '../../../types/index';
import { Button } from '../../../components/ui/index';
import { Avatar } from '../../../components/ui/index';
import { Tooltip } from '../../../components/ui/index';
import { DataTable } from '../../../components/shared/DataTable';
import type { Column } from '../../../components/shared/DataTable';
import { SLACountdown } from '../../../components/shared/SLACountdown';
import { EmptyState } from '../../../components/shared/EmptyState';
import { PageWrapper } from '../../../components/layout/PageWrapper';
import { DEPARTMENTS, getDeptById } from '../../../mocks/departments';
import { USERS, getUserById } from '../../../mocks/users';
import { useTicketFilters } from '../hooks/useTicketFilters';
import { useAuthStore } from '../../../store/authStore';
import { TicketFilters } from './TicketFilters';
import { TicketStatusBadge } from './TicketStatusBadge';
import { TicketPriorityBadge } from './TicketPriorityBadge';

interface TicketListProps {
  title: string;
  tickets: Ticket[];
  loading?: boolean;
  showDepartmentFilter?: boolean;
  showAssigneeFilter?: boolean;
}

export function TicketList({
  title,
  tickets,
  loading = false,
  showDepartmentFilter: showDepartmentFilterProp = true,
  showAssigneeFilter = true,
}: TicketListProps) {
  const navigate = useNavigate();
  // Only the super admin filters across departments; everyone else is already department-scoped.
  const isRootAdmin = useAuthStore((s) => s.currentUser?.role === 'root_admin');
  const showDepartmentFilter = showDepartmentFilterProp && isRootAdmin;
  const { filters, setFilter, resetFilters, filteredTickets } = useTicketFilters(tickets);
  const staleDeptFilter = !showDepartmentFilter && filters.departmentIds.length > 0;

  // A department filter left over from an admin session (dev role switcher) must not
  // silently hide tickets from someone who can't see or clear it.
  useEffect(() => {
    if (staleDeptFilter) setFilter({ departmentIds: [] });
  }, [staleDeptFilter, setFilter]);

  const columns: Column<Ticket>[] = [
    {
      key: 'id',
      header: 'ID',
      width: '80px',
      render: (t) => (
        <span className="text-xs font-medium text-text-tertiary font-mono tracking-wide">#{t.id.toUpperCase()}</span>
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
      render: (t) => <TicketStatusBadge status={t.status} ticketId={t.id} readOnly />,
    },
    {
      key: 'priority',
      header: 'Priority',
      width: '100px',
      sortable: true,
      render: (t) => <TicketPriorityBadge priority={t.priority} />,
    },
    {
      key: 'department',
      header: 'Department',
      width: '130px',
      render: (t) => {
        const dept = getDeptById(t.departmentId);
        return <span className="text-sm text-text-secondary">{dept?.name ?? t.departmentId}</span>;
      },
    },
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
        const dept = getDeptById(t.departmentId);
        return dept ? (
          <SLACountdown createdAt={t.createdAt} slaDurationMs={dept.sla.resolutionTimeMs} variant="pill" />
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

  const depts = showDepartmentFilter ? DEPARTMENTS : [];
  const users = showAssigneeFilter ? USERS : [];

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
          departments={depts}
          users={users}
          showDepartmentFilter={showDepartmentFilter}
        />
        <DataTable
          columns={columns}
          data={filteredTickets}
          keyExtractor={(t) => t.id}
          onRowClick={(t) => navigate(`/tickets/${t.id}`)}
          loading={loading}
          pageSize={15}
          stickyHeader
          emptyState={
            <EmptyState
              title="No tickets found"
              description="Try adjusting your filters or create a new ticket."
            />
          }
        />
      </div>
    </PageWrapper>
  );
}
