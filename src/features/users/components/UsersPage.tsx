import { useState, useMemo } from 'react';
import type { ReactElement } from 'react';
import { format } from 'date-fns';
import { Search, UserPlus, MoreVertical, Mail, Building2, Calendar, Clock } from 'lucide-react';
import { PageWrapper } from '../../../components/layout/PageWrapper.js';
import { Button, Input, Select, Avatar, Dropdown, Modal, Badge, getStatusVariant } from '../../../components/ui/index.js';
import { DataTable } from '../../../components/shared/DataTable.js';
import type { Column } from '../../../components/shared/DataTable.js';
import { ConfirmDialog } from '../../../components/shared/ConfirmDialog.js';
import { EmptyState } from '../../../components/shared/EmptyState.js';
import { useUserStore } from '@/store/userStore';
import { useAuthStore } from '@/store/authStore';
import { usersApi } from '@/services/users';
import { formatRole, ROLE_LABELS } from '@/lib/roles';
import { RemoveUserDialog } from './RemoveUserDialog.js';
import { EditUserAccessModal } from './EditUserAccessModal.js';
import { DEPARTMENTS } from '../../../mocks/departments.js';
import { TICKETS } from '../../../mocks/tickets.js';
import { useToast } from '../../../hooks/useToast.js';
import { useModal } from '../../../hooks/useModal.js';
import type { User } from '../../../types/index.js';
import { UserStatusBadge } from './UserStatusBadge.js';
import { AddUserModal } from './AddUserModal.js';

function getDeptName(deptId: string | null): string {
  if (!deptId) return 'N/A';
  return DEPARTMENTS.find((d) => d.id === deptId)?.name ?? 'N/A';
}

function formatStatus(s: string): string {
  return s.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

interface UserDetailModalProps {
  user: User | null;
  onClose: () => void;
  /** When set, the modal shows access controls (super admin, not your own account). */
  onToggleAccess?: (u: User) => void;
  onRemove?: (u: User) => void;
}

function UserDetailModal({ user, onClose, onToggleAccess, onRemove }: UserDetailModalProps): ReactElement | null {
  if (!user) return null;
  const footer = onToggleAccess && onRemove ? (
    <>
      <Button variant="ghost" onClick={() => onRemove(user)} className="text-error mr-auto">Remove user…</Button>
      <Button variant={user.status === 'active' ? 'danger' : 'primary'} onClick={() => onToggleAccess(user)}>
        {user.status === 'active' ? 'Disable access' : 'Enable access'}
      </Button>
    </>
  ) : undefined;
  const userTickets = TICKETS.filter((t) => t.requestorId === user.id);
  const shown = userTickets.slice(0, 5);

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
        <div className="flex items-start gap-2 py-3 px-4 bg-bg-subtle rounded-md border border-border-default [&>div]:flex [&>div]:flex-col [&>div]:min-w-0"><Mail size={13} className="text-text-tertiary shrink-0 mt-0.5" /><div><span className="text-xs text-text-tertiary block mb-0.5">Email</span><span className="text-sm font-medium text-text-primary block">{user.email}</span></div></div>
        <div className="flex items-start gap-2 py-3 px-4 bg-bg-subtle rounded-md border border-border-default [&>div]:flex [&>div]:flex-col [&>div]:min-w-0"><Building2 size={13} className="text-text-tertiary shrink-0 mt-0.5" /><div><span className="text-xs text-text-tertiary block mb-0.5">Department</span><span className="text-sm font-medium text-text-primary block">{getDeptName(user.departmentId)}</span></div></div>
        <div className="flex items-start gap-2 py-3 px-4 bg-bg-subtle rounded-md border border-border-default [&>div]:flex [&>div]:flex-col [&>div]:min-w-0"><Calendar size={13} className="text-text-tertiary shrink-0 mt-0.5" /><div><span className="text-xs text-text-tertiary block mb-0.5">Date Joined</span><span className="text-sm font-medium text-text-primary block">{format(new Date(user.joinDate), 'MMM d, yyyy')}</span></div></div>
        <div className="flex items-start gap-2 py-3 px-4 bg-bg-subtle rounded-md border border-border-default [&>div]:flex [&>div]:flex-col [&>div]:min-w-0"><Clock size={13} className="text-text-tertiary shrink-0 mt-0.5" /><div><span className="text-xs text-text-tertiary block mb-0.5">Last Login</span><span className="text-sm font-medium text-text-primary block">{user.lastLogin ? format(new Date(user.lastLogin), 'MMM d, yyyy h:mm a') : 'Never'}</span></div></div>
      </div>

      <div className="border-t border-t-border-default pt-4">
        <h4 className="text-sm font-semibold text-text-primary flex items-center gap-2 mb-3">Tickets Raised <span className="inline-flex items-center justify-center min-w-5 h-5 py-0 px-1 rounded-full bg-primary-subtle text-primary text-xs font-semibold">{userTickets.length}</span></h4>
        {shown.length === 0 ? (
          <p className="text-sm text-text-tertiary m-0 py-3 px-0">No tickets raised yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {shown.map((t) => (
              <div key={t.id} className="flex items-center justify-between py-2 px-3 bg-bg-subtle rounded-md border border-border-default gap-3">
                <span className="text-sm text-text-primary flex-1 whitespace-nowrap overflow-hidden text-ellipsis">{t.title}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant={getStatusVariant(t.status)} size="sm">{formatStatus(t.status)}</Badge>
                  <span className="text-xs text-text-tertiary">{format(new Date(t.createdAt), 'MMM d')}</span>
                </div>
              </div>
            ))}
            {userTickets.length > 5 && (
              <p className="text-xs text-primary cursor-pointer mt-2">+ {userTickets.length - 5} more tickets</p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

export function UsersPage(): ReactElement {
  const { toast } = useToast();
  const addModal = useModal();
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [suspendUserId, setSuspendUserId] = useState<string | null>(null);
  const [resetUserId, setResetUserId] = useState<string | null>(null);
  const [removeUserId, setRemoveUserId] = useState<string | null>(null);
  const [accessUser, setAccessUser] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [detailUser, setDetailUser] = useState<User | null>(null);
  const allUsers = useUserStore((s) => s.users);
  const currentUser = useAuthStore((s) => s.currentUser);
  const isAdmin = currentUser?.role === 'root_admin';
  const isDeptHead = currentUser?.role === 'dept_head';

  const deptOptions = [
    { value: '', label: 'All Departments' },
    ...DEPARTMENTS.map((d) => ({ value: d.id, label: d.name })),
  ];
  const roleOptions = [
    { value: '', label: 'All Roles' },
    ...Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label })),
  ];
  const statusOptions = [
    { value: '', label: 'All Status' },
    { value: 'active', label: 'Active' },
    { value: 'suspended', label: 'Disabled' },
  ];

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return allUsers.filter((u) => {
      if (u.status === 'removed') return false;
      if (isDeptHead && u.departmentId !== currentUser?.departmentId) return false;
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
      if (deptFilter && u.departmentId !== deptFilter) return false;
      if (roleFilter && u.role !== roleFilter) return false;
      if (statusFilter && u.status !== statusFilter) return false;
      return true;
    });
  }, [allUsers, search, deptFilter, roleFilter, statusFilter, isDeptHead, currentUser?.departmentId]);

  const suspendTarget = allUsers.find((u) => u.id === suspendUserId);
  const removeTarget = allUsers.find((u) => u.id === removeUserId) ?? null;

  async function handleSuspend(): Promise<void> {
    if (!suspendTarget) return;
    const disabling = suspendTarget.status === 'active';
    setBusy(true);
    try {
      if (disabling) await usersApi.disable(suspendTarget.id);
      else await usersApi.enable(suspendTarget.id);
      toast({ type: 'success', message: `${suspendTarget.name} ${disabling ? 'disabled — signed out everywhere' : 're-enabled'}` });
      setSuspendUserId(null);
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update user' });
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(): Promise<void> {
    if (!removeTarget) return;
    setBusy(true);
    try {
      await usersApi.remove(removeTarget.id);
      toast({ type: 'success', message: `${removeTarget.name} was removed` });
      setRemoveUserId(null);
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to remove user' });
    } finally {
      setBusy(false);
    }
  }

  function handleResetPassword(): void {
    toast({ type: 'success', message: 'Password reset email sent' });
    setResetUserId(null);
  }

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
    ...(isAdmin ? [{ key: 'department' as const, header: 'Department', render: (u: User) => getDeptName(u.departmentId) }] : []),
    { key: 'role', header: 'Role', sortable: true, render: (u) => formatRole(u.role) },
    { key: 'status', header: 'Status', render: (u) => <UserStatusBadge status={u.status} /> },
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
                onClick={(e) => { e.stopPropagation(); setSuspendUserId(u.id); }}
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
            ...(isAdmin && u.id !== currentUser?.id
              ? [
                  { label: 'Edit role & department', onClick: () => setAccessUser(u), dividerAfter: true },
                  { label: 'Reset Password', onClick: () => setResetUserId(u.id) },
                  { label: u.status === 'active' ? 'Disable User' : 'Enable User', onClick: () => setSuspendUserId(u.id), dividerAfter: true },
                  { label: 'Remove User…', variant: 'danger' as const, onClick: () => setRemoveUserId(u.id) },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <PageWrapper title="Users" subtitle="Manage user accounts, roles, and permissions" actions={isAdmin ? <Button leftIcon={<UserPlus size={16} />} onClick={addModal.open}>Add User</Button> : undefined}>
      <div className="flex items-center gap-3 flex-wrap mb-5">
        <Input placeholder="Search by name or email…" leftIcon={<Search size={15} />} value={search} onChange={(e) => setSearch(e.target.value)} wrapperClassName={'min-w-65 flex-[1_1_260px]'} />
        {isAdmin && <Select options={deptOptions} value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} wrapperClassName={'min-w-37.5 flex-[0_1_160px]'} />}
        <Select options={roleOptions} value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} wrapperClassName={'min-w-37.5 flex-[0_1_160px]'} />
        <Select options={statusOptions} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} wrapperClassName={'min-w-37.5 flex-[0_1_160px]'} />
      </div>

      <DataTable<User>
        columns={columns}
        data={filtered}
        keyExtractor={(u) => u.id}
        pageSize={10}
        emptyState={<EmptyState title="No users found" description={search ? 'Try adjusting your search.' : 'No users have been added yet.'} />}
      />

      <UserDetailModal
        user={detailUser ? (allUsers.find((u) => u.id === detailUser.id) ?? null) : null}
        onClose={() => setDetailUser(null)}
        onToggleAccess={isAdmin && detailUser?.id !== currentUser?.id ? (u) => setSuspendUserId(u.id) : undefined}
        onRemove={isAdmin && detailUser?.id !== currentUser?.id ? (u) => { setDetailUser(null); setRemoveUserId(u.id); } : undefined}
      />
      <AddUserModal isOpen={addModal.isOpen} onClose={addModal.close} />

      <EditUserAccessModal user={accessUser} departments={DEPARTMENTS} onClose={() => setAccessUser(null)} onSaved={() => {}} />
      <RemoveUserDialog user={removeTarget} loading={busy} onClose={() => setRemoveUserId(null)} onConfirm={() => void handleRemove()} />

      <ConfirmDialog
        isOpen={!!suspendUserId}
        onClose={() => setSuspendUserId(null)}
        onConfirm={() => void handleSuspend()}
        loading={busy}
        title={suspendTarget?.status === 'active' ? 'Disable user?' : 'Enable user?'}
        description={
          suspendTarget?.status === 'active'
            ? `${suspendTarget?.name} will be signed out everywhere and won't be able to sign in until re-enabled. Their tickets, department and history stay as they are.`
            : `${suspendTarget?.name} will be able to sign in again.`
        }
        confirmLabel={suspendTarget?.status === 'active' ? 'Disable user' : 'Enable user'}
        danger={suspendTarget?.status === 'active'}
      />
      <ConfirmDialog
        isOpen={!!resetUserId}
        onClose={() => setResetUserId(null)}
        onConfirm={handleResetPassword}
        title="Reset Password"
        description="Send a password reset email to this user?"
        confirmLabel="Send Reset Email"
      />
    </PageWrapper>
  );
}
