import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Search, UserPlus, MoreVertical, Mail, Building2, Calendar, Clock, Phone, ShieldCheck } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button, Input, Select, Avatar, Dropdown, Modal, Badge, getStatusVariant } from '@/components/ui/index';
import { DataTable } from '@/components/shared/DataTable';
import type { Column } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import { useModal } from '@/hooks/useModal';
import { useDebounce } from '@/hooks/useDebounce';
import { cn } from '@/lib/cn';
import { useDisableUser, useEnableUser, useRemoveUser, useResetUserMfa, useResetUserPassword, useUsers } from '@/queries/users';
import { useDepartments } from '@/queries/departments';
import { useTickets } from '@/queries/tickets';
import { formatRole, ROLE_LABELS } from '@/lib/roles';
import type { User, UserRole } from '@/types/index';
import { RemoveUserDialog } from './RemoveUserDialog';
import { EditUserAccessModal } from './EditUserAccessModal';
import { UserStatusBadge } from './UserStatusBadge';
import { AddUserModal } from './AddUserModal';

const PAGE_SIZE = 10;
const INFO_TILE =
  'flex items-start gap-2 py-3 px-4 bg-bg-subtle rounded-md border border-border-default [&>div]:flex [&>div]:flex-col [&>div]:min-w-0';

function formatStatus(s: string): string {
  return s.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

interface UserDetailModalProps {
  user: User | null;
  departmentName: string;
  onClose: () => void;
  /** When set, the modal shows access controls (root admin, not your own account). */
  onToggleAccess?: (u: User) => void;
  onRemove?: (u: User) => void;
}

function UserDetailModal({ user, departmentName, onClose, onToggleAccess, onRemove }: UserDetailModalProps): ReactElement | null {
  const navigate = useNavigate();
  const userId = user?.id;
  const ticketsQuery = useTickets(
    { requestorId: userId, limit: 5, sortBy: 'createdAt', sortOrder: 'desc' },
    { enabled: !!userId },
  );
  // keepPreviousData would show the previous user's tickets while this user's load.
  const tickets = ticketsQuery.isPlaceholderData || !ticketsQuery.data
    ? (ticketsQuery.isError ? { rows: [], total: 0 } : null)
    : { rows: ticketsQuery.data.data, total: ticketsQuery.data.total };

  if (!user) return null;
  const footer = onToggleAccess && onRemove ? (
    <>
      <Button variant="ghost" onClick={() => onRemove(user)} className="text-error mr-auto">Remove user…</Button>
      <Button variant={user.status === 'active' ? 'danger' : 'primary'} onClick={() => onToggleAccess(user)}>
        {user.status === 'active' ? 'Disable access' : 'Enable access'}
      </Button>
    </>
  ) : undefined;

  return (
    <Modal isOpen title={user.name} onClose={onClose} size="lg" footer={footer}>
      <div className="flex items-center gap-4 border-b border-b-border-default mb-5 pb-5">
        <Avatar initials={user.avatarInitials} color={user.avatarColor} size="lg" name={user.name} online={user.isOnline} />
        <div className="flex flex-col gap-2">
          <span className="text-xl font-semibold text-text-primary">{user.name}</span>
          <div className="flex items-center gap-2">
            <Badge variant="info" size="sm">{formatRole(user.role)}</Badge>
            <UserStatusBadge status={user.status} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_1fr] gap-3 mb-5">
        <div className={INFO_TILE}><Mail size={13} className="text-text-tertiary shrink-0 mt-0.5" /><div><span className="text-xs text-text-tertiary block mb-0.5">Email</span><span className="text-sm font-medium text-text-primary block truncate">{user.email}</span></div></div>
        <div className={INFO_TILE}><Building2 size={13} className="text-text-tertiary shrink-0 mt-0.5" /><div><span className="text-xs text-text-tertiary block mb-0.5">Department</span><span className="text-sm font-medium text-text-primary block">{departmentName}</span></div></div>
        <div className={INFO_TILE}><Calendar size={13} className="text-text-tertiary shrink-0 mt-0.5" /><div><span className="text-xs text-text-tertiary block mb-0.5">Date Joined</span><span className="text-sm font-medium text-text-primary block">{format(new Date(user.joinDate), 'MMM d, yyyy')}</span></div></div>
        <div className={INFO_TILE}><Clock size={13} className="text-text-tertiary shrink-0 mt-0.5" /><div><span className="text-xs text-text-tertiary block mb-0.5">Last Login</span><span className="text-sm font-medium text-text-primary block">{user.lastLogin ? format(new Date(user.lastLogin), 'MMM d, yyyy h:mm a') : 'Never'}</span></div></div>
        {user.phoneNumber && (
          <div className={INFO_TILE}><Phone size={13} className="text-text-tertiary shrink-0 mt-0.5" /><div><span className="text-xs text-text-tertiary block mb-0.5">Phone</span><span className="text-sm font-medium text-text-primary block">{user.phoneNumber}</span></div></div>
        )}
      </div>

      <div className="border-t border-t-border-default pt-4">
        <h4 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-3">
          Tickets Raised
          <span className="inline-flex items-center justify-center min-w-5 h-5 py-0 px-1 rounded-full bg-primary-subtle text-primary text-xs font-semibold">{tickets ? tickets.total : '…'}</span>
        </h4>
        {!tickets ? (
          <p className="text-sm text-text-tertiary m-0 py-3 px-0">Loading tickets…</p>
        ) : tickets.rows.length === 0 ? (
          <p className="text-sm text-text-tertiary m-0 py-3 px-0">No tickets raised yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {tickets.rows.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => { onClose(); void navigate(`/tickets/${t.id}`); }}
                className="flex items-center justify-between py-2 px-3 bg-bg-subtle rounded-md border border-border-default gap-3 cursor-pointer text-left transition-colors duration-150 ease-ui hover:border-border-strong"
              >
                <span className="text-sm text-text-primary flex-1 whitespace-nowrap overflow-hidden text-ellipsis">{t.title}</span>
                <span className="flex items-center gap-2 shrink-0">
                  <Badge variant={getStatusVariant(t.status)} size="sm">{formatStatus(t.status)}</Badge>
                  <span className="text-xs text-text-tertiary">{format(new Date(t.createdAt), 'MMM d')}</span>
                </span>
              </button>
            ))}
            {tickets.total > tickets.rows.length && (
              <p className="text-xs text-text-tertiary mt-2">+ {tickets.total - tickets.rows.length} more tickets</p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

type ConfirmTarget = { kind: 'access' | 'reset' | 'remove' | 'mfa'; user: User };

export function UsersPage(): ReactElement {
  const { toast } = useToast();
  const addModal = useModal();
  const currentUser = useAuthStore((s) => s.currentUser);
  const isAdmin = currentUser?.role === 'root_admin';
  const isDeptHead = currentUser?.role === 'dept_head';

  // Filters and page live in the URL so a refresh or shared link keeps the view.
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const deptFilter = searchParams.get('dept') ?? '';
  const roleFilter = searchParams.get('role') ?? '';
  const statusFilter = searchParams.get('status') ?? '';
  const page = Math.max(1, Number(searchParams.get('page')) || 1);
  const [search, setSearch] = useState(q);
  const debouncedSearch = useDebounce(search.trim(), 300);

  function updateParams(patch: Partial<Record<'q' | 'dept' | 'role' | 'status' | 'page', string>>): void {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      // Any filter change starts again at page 1.
      if (!('page' in patch)) next.delete('page');
      return next;
    }, { replace: 'q' in patch });
  }

  useEffect(() => {
    if (debouncedSearch !== q) updateParams({ q: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const [confirm, setConfirm] = useState<ConfirmTarget | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [accessId, setAccessId] = useState<string | null>(null);

  // Department heads are scoped to their own department by the API; no department filter needed.
  const usersQuery = useUsers({
    search: q || undefined,
    departmentId: isAdmin ? deptFilter || undefined : undefined,
    role: roleFilter || undefined,
    status: statusFilter || undefined,
    page,
    limit: PAGE_SIZE,
  });
  const users = usersQuery.data?.data ?? [];
  const total = usersQuery.data?.total ?? 0;
  const loading = usersQuery.isPending;
  const departments = useDepartments({ limit: 100 }, { enabled: isAdmin }).data?.data ?? [];

  // The open modals follow the cached list, so they show fresh data after a change.
  const detailUser = users.find((u) => u.id === detailId) ?? null;
  const accessUser = users.find((u) => u.id === accessId) ?? null;
  const setDetailUser = (u: User | null) => setDetailId(u?.id ?? null);
  const setAccessUser = (u: User | null) => setAccessId(u?.id ?? null);

  const disableUser = useDisableUser();
  const enableUser = useEnableUser();
  const removeUser = useRemoveUser();
  const resetPassword = useResetUserPassword();
  const resetMfa = useResetUserMfa();
  const busy = disableUser.isPending || enableUser.isPending || removeUser.isPending || resetPassword.isPending || resetMfa.isPending;

  // A page past the end (e.g. after removing the last user on it) falls back to the last page.
  useEffect(() => {
    if (!loading && !usersQuery.isPlaceholderData && page > 1 && users.length === 0 && total > 0) {
      updateParams({ page: String(Math.ceil(total / PAGE_SIZE)) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, usersQuery.isPlaceholderData, page, users.length, total]);

  function deptName(u: User): string {
    return u.departmentName ?? departments.find((d) => d.id === u.departmentId)?.name ?? (u.departmentId ? '—' : 'N/A');
  }

  const deptOptions = [
    { value: '', label: 'All Departments' },
    ...departments.map((d) => ({ value: d.id, label: d.name })),
  ];
  const roleOptions = [
    { value: '', label: 'All Roles' },
    ...(Object.entries(ROLE_LABELS) as [UserRole, string][])
      // A department has no root admins or analysts in it.
      .filter(([value]) => isAdmin || (value !== 'root_admin' && value !== 'analyst'))
      .map(([value, label]) => ({ value, label })),
  ];
  const statusOptions = [
    { value: '', label: 'All Status' },
    { value: 'active', label: 'Active' },
    { value: 'suspended', label: 'Disabled' },
  ];

  async function runConfirmed(): Promise<void> {
    if (!confirm) return;
    const { kind, user } = confirm;
    try {
      if (kind === 'access') {
        const disabling = user.status === 'active';
        if (disabling) await disableUser.mutateAsync(user.id);
        else await enableUser.mutateAsync(user.id);
        toast({ type: 'success', message: `${user.name} ${disabling ? 'disabled — signed out everywhere' : 're-enabled'}` });
      } else if (kind === 'remove') {
        await removeUser.mutateAsync(user.id);
        toast({ type: 'success', message: `${user.name} was removed` });
      } else if (kind === 'mfa') {
        await resetMfa.mutateAsync(user.id);
        toast({ type: 'success', message: `${user.name}'s two-step sign-in was reset — signed out everywhere` });
      } else {
        const res = await resetPassword.mutateAsync(user.id);
        toast({ type: res.emailed === false ? 'warning' : 'success', message: res.message });
      }
      setConfirm(null);
      setDetailUser(null);
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Something went wrong' });
    }
  }

  const canManage = (u: User) => isAdmin && u.id !== currentUser?.id;

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'Name',
      sortable: true,
      render: (u) => (
        <button className="group/name-cell flex items-center gap-3 bg-transparent border-0 p-0 cursor-pointer text-left" onClick={() => setDetailUser(u)}>
          <Avatar initials={u.avatarInitials} color={u.avatarColor} size="sm" name={u.name} online={u.isOnline} />
          <div className="flex flex-col gap-0.5">
            <span className="group-hover/name-cell:text-primary group-hover/name-cell:underline text-sm font-medium text-text-primary transition-colors duration-150 ease-ui">{u.name}</span>
            <span className="text-xs text-text-tertiary">{u.email}</span>
          </div>
        </button>
      ),
    },
    ...(isAdmin ? [{ key: 'department', header: 'Department', render: (u: User) => deptName(u) }] : []),
    { key: 'role', header: 'Role', sortable: true, render: (u) => formatRole(u.role) },
    {
      key: 'status',
      header: 'Status',
      render: (u) => (
        <span className="inline-flex items-center gap-1.5">
          <UserStatusBadge status={u.status} />
          {isAdmin && u.mfaEnabled && (
            <span className="inline-flex text-success" title="Two-step sign-in is on" aria-label="Two-step sign-in is on">
              <ShieldCheck size={14} />
            </span>
          )}
        </span>
      ),
    },
    ...(isAdmin
      ? [{
          key: 'access',
          header: 'Portal access',
          render: (u: User) =>
            u.id === currentUser?.id ? (
              <span className="text-xs text-text-tertiary">You</span>
            ) : (
              <Button
                size="sm"
                variant={u.status === 'active' ? 'outline' : 'secondary'}
                onClick={(e) => { e.stopPropagation(); setConfirm({ kind: 'access', user: u }); }}
              >
                {u.status === 'active' ? 'Disable' : 'Enable'}
              </Button>
            ),
        }]
      : []),
    { key: 'lastLogin', header: 'Last Login', render: (u) => u.lastLogin ? format(new Date(u.lastLogin), 'MMM d, yyyy') : 'Never' },
    { key: 'joinDate', header: 'Date Joined', sortable: true, render: (u) => format(new Date(u.joinDate), 'MMM d, yyyy') },
    {
      key: 'actions',
      header: '',
      width: '48px',
      render: (u) => (
        <Dropdown
          align="right"
          trigger={<Button variant="ghost" size="sm" aria-label="User actions"><MoreVertical size={15} /></Button>}
          items={[
            { label: 'View Profile', onClick: () => setDetailUser(u) },
            ...(canManage(u)
              ? [
                  { label: 'Edit role & department', onClick: () => setAccessUser(u), dividerAfter: true },
                  { label: 'Reset Password', onClick: () => setConfirm({ kind: 'reset', user: u }) },
                  ...(u.mfaEnabled ? [{ label: 'Reset two-step sign-in', onClick: () => setConfirm({ kind: 'mfa' as const, user: u }) }] : []),
                  { label: u.status === 'active' ? 'Disable User' : 'Enable User', onClick: () => setConfirm({ kind: 'access', user: u }), dividerAfter: true },
                  { label: 'Remove User…', variant: 'danger' as const, onClick: () => setConfirm({ kind: 'remove', user: u }) },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  const filtered = !!(q || deptFilter || roleFilter || statusFilter);
  const accessTarget = confirm?.kind === 'access' ? confirm.user : null;
  const disabling = accessTarget?.status === 'active';

  return (
    <PageWrapper
      title={isDeptHead ? 'Team Members' : 'Users'}
      subtitle={
        isDeptHead
          ? `People in ${currentUser?.departmentName ?? 'your department'} · ${total} ${total === 1 ? 'person' : 'people'}`
          : `Manage user accounts, roles, and permissions · ${total} ${total === 1 ? 'user' : 'users'}`
      }
      actions={isAdmin ? <Button leftIcon={<UserPlus size={16} />} onClick={addModal.open}>Add User</Button> : undefined}
    >
      <div className="flex items-center gap-3 flex-wrap mb-5">
        <Input placeholder="Search by name or email…" leftIcon={<Search size={15} />} value={search} onChange={(e) => setSearch(e.target.value)} wrapperClassName="min-w-65 flex-[1_1_260px]" aria-label="Search users" />
        {isAdmin && <Select options={deptOptions} value={deptFilter} onChange={(e) => updateParams({ dept: e.target.value })} wrapperClassName="min-w-37.5 flex-[0_1_160px]" aria-label="Department" />}
        <Select options={roleOptions} value={roleFilter} onChange={(e) => updateParams({ role: e.target.value })} wrapperClassName="min-w-37.5 flex-[0_1_160px]" aria-label="Role" />
        <Select options={statusOptions} value={statusFilter} onChange={(e) => updateParams({ status: e.target.value })} wrapperClassName="min-w-37.5 flex-[0_1_160px]" aria-label="Status" />
      </div>

      {usersQuery.isError && !usersQuery.data ? (
        <EmptyState
          title="Couldn't load users"
          description={usersQuery.error.message}
          action={<Button variant="outline" size="sm" onClick={() => void usersQuery.refetch()}>Try again</Button>}
        />
      ) : (
        <div className={cn('transition-opacity', usersQuery.isFetching && !loading && 'opacity-60')}>
          <DataTable<User>
            columns={columns}
            data={users}
            keyExtractor={(u) => u.id}
            loading={loading}
            serverPagination={{ page, pageSize: PAGE_SIZE, totalItems: total, onPageChange: (p) => updateParams({ page: String(p) }) }}
            emptyState={
              loading
                ? <EmptyState title="Loading users…" description="Please wait." />
                : <EmptyState title="No users found" description={filtered ? 'Try adjusting your search or filters.' : 'No users have been added yet.'} />
            }
          />
        </div>
      )}

      <UserDetailModal
        user={detailUser}
        departmentName={detailUser ? deptName(detailUser) : ''}
        onClose={() => setDetailUser(null)}
        onToggleAccess={detailUser && canManage(detailUser) ? (u) => setConfirm({ kind: 'access', user: u }) : undefined}
        onRemove={detailUser && canManage(detailUser) ? (u) => { setDetailUser(null); setConfirm({ kind: 'remove', user: u }); } : undefined}
      />

      {isAdmin && (
        <>
          <AddUserModal isOpen={addModal.isOpen} onClose={addModal.close} departments={departments} />
          <EditUserAccessModal user={accessUser} departments={departments} onClose={() => setAccessUser(null)} />
        </>
      )}
      <RemoveUserDialog
        user={confirm?.kind === 'remove' ? confirm.user : null}
        loading={busy}
        onClose={() => setConfirm(null)}
        onConfirm={() => void runConfirmed()}
      />

      <ConfirmDialog
        isOpen={!!accessTarget}
        onClose={() => setConfirm(null)}
        onConfirm={() => void runConfirmed()}
        loading={busy}
        title={disabling ? 'Disable user?' : 'Enable user?'}
        description={
          disabling
            ? `${accessTarget?.name} will be signed out everywhere and won't be able to sign in until re-enabled. Their tickets, department and history stay as they are.`
            : `${accessTarget?.name} will be able to sign in again.`
        }
        confirmLabel={disabling ? 'Disable user' : 'Enable user'}
        danger={disabling}
      />
      <ConfirmDialog
        isOpen={confirm?.kind === 'reset'}
        onClose={() => setConfirm(null)}
        onConfirm={() => void runConfirmed()}
        loading={busy}
        title="Reset password?"
        description={`${confirm?.user.name} will be signed out and emailed a temporary password at ${confirm?.user.email}. They'll choose a new password the next time they sign in.`}
        confirmLabel="Reset & email"
      />
      <ConfirmDialog
        isOpen={confirm?.kind === 'mfa'}
        onClose={() => setConfirm(null)}
        onConfirm={() => void runConfirmed()}
        loading={busy}
        title="Reset two-step sign-in?"
        description={`Use this when ${confirm?.user.name} has lost their phone. Their authenticator app and recovery codes stop working and they're signed out everywhere. They can sign in with just their password, then set up a new app (they'll be made to if your organisation requires it).`}
        confirmLabel="Reset two-step sign-in"
        danger
      />
    </PageWrapper>
  );
}
