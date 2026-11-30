import { useState, useEffect, useCallback } from 'react';
import type { ReactElement } from 'react';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Search, UserPlus, MoreVertical, Mail, Building2, Calendar, Clock } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper.js';
import { Button, Input, Select, Avatar, Dropdown, Modal, Badge } from '@/components/ui/index.js';
import { DataTable } from '@/components/shared/DataTable.js';
import type { Column } from '@/components/shared/DataTable.js';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog.js';
import { EmptyState } from '@/components/shared/EmptyState.js';
import { useUIStore } from '@/store/uiStore.js';
import { useModal } from '@/hooks/useModal.js';
import { useAuthStore } from '@/store/authStore.js';
import { usersApi } from '@/api/users.js';
import { departmentsApi } from '@/api/departments.js';
import type { User, Department } from '@/types/index.js';
import { UserStatusBadge } from './UserStatusBadge.js';
import { AddUserModal } from './AddUserModal.js';
import { RemoveUserDialog } from './RemoveUserDialog.js';
import { EditUserAccessModal } from './EditUserAccessModal.js';
import { formatRole, ROLE_LABELS } from '@/lib/roles';
import styles from './UsersPage.module.css';



interface UserDetailModalProps {
  user: User | null;
  onClose: () => void;
  getDeptName: (id: string | null) => string;
}

function UserDetailModal({ user, onClose, getDeptName }: UserDetailModalProps): ReactElement | null {
  if (!user) return null;

  return (
    <Modal isOpen title={user.name} onClose={onClose} size="lg">
      <div className={styles.detailTop}>
        <Avatar initials={user.avatarInitials} color={user.avatarColor} size="lg" name={user.name} online={user.isOnline} />
        <div className={styles.detailMeta}>
          <span className={styles.detailName}>{user.name}</span>
          <div className={styles.detailBadges}>
            <Badge variant="info" size="sm">{formatRole(user.role)}</Badge>
            <UserStatusBadge status={user.status} />
          </div>
        </div>
      </div>

      <div className={styles.infoGrid}>
        <div className={styles.infoItem}><Mail size={13} className={styles.infoIcon} /><div><span className={styles.infoLabel}>Email</span><span className={styles.infoValue}>{user.email}</span></div></div>
        <div className={styles.infoItem}><Building2 size={13} className={styles.infoIcon} /><div><span className={styles.infoLabel}>Department</span><span className={styles.infoValue}>{getDeptName(user.departmentId)}</span></div></div>
        <div className={styles.infoItem}><Calendar size={13} className={styles.infoIcon} /><div><span className={styles.infoLabel}>Date Joined</span><span className={styles.infoValue}>{format(new Date(user.joinDate), 'MMM d, yyyy')}</span></div></div>
        <div className={styles.infoItem}><Clock size={13} className={styles.infoIcon} /><div><span className={styles.infoLabel}>Last Login</span><span className={styles.infoValue}>{user.lastLogin ? format(new Date(user.lastLogin), 'MMM d, yyyy h:mm a') : 'Never'}</span></div></div>
      </div>
    </Modal>
  );
}

interface ConfirmTarget {
  kind: 'suspend' | 'reset' | 'remove';
  id: string;
}

export function UsersPage(): ReactElement {
  const addToast = useUIStore((s) => s.addToast);
  const addModal = useModal();
  const currentUser = useAuthStore((s) => s.currentUser);
  const isAdmin = currentUser?.role === 'root_admin';
  const isDeptHead = currentUser?.role === 'dept_head';

  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get('search') ?? '';
  const deptFilter = searchParams.get('dept') ?? '';
  const roleFilter = searchParams.get('role') ?? '';
  const statusFilter = searchParams.get('status') ?? '';
  const page = Number(searchParams.get('page') ?? '1') || 1;

  function updateFilters(patch: Partial<{ search: string; dept: string; role: string; status: string }>): void {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value); else next.delete(key);
      }
      next.delete('page');
      return next;
    });
  }

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<Department[]>([]);

  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [detailUser, setDetailUser] = useState<User | null>(null);
  const [accessUser, setAccessUser] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);

  const PAGE_LIMIT = 10;

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const result = await usersApi.list({
        search: search || undefined,
        departmentId: isDeptHead && currentUser?.departmentId
          ? currentUser.departmentId
          : deptFilter || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        page,
        limit: PAGE_LIMIT,
      });
      setUsers(result.data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load users';
      addToast({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  }, [search, deptFilter, roleFilter, statusFilter, page, addToast, isDeptHead, currentUser?.departmentId]);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    void departmentsApi.list({ limit: 200 }).then((res) => setDepartments(res.data));
  }, []);

  function getDeptName(deptId: string | null): string {
    if (!deptId) return 'N/A';
    return departments.find((d) => d.id === deptId)?.name ?? 'N/A';
  }

  const deptOptions = [
    { value: '', label: 'All Departments' },
    ...departments.map((d) => ({ value: d.id, label: d.name })),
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

  const suspendTarget = confirmTarget?.kind === 'suspend' ? users.find((u) => u.id === confirmTarget.id) : undefined;
  const removeTarget = confirmTarget?.kind === 'remove' ? (users.find((u) => u.id === confirmTarget.id) ?? null) : null;

  async function handleToggleDisabled(): Promise<void> {
    if (!suspendTarget) return;
    const disabling = suspendTarget.status === 'active';
    setBusy(true);
    try {
      if (disabling) await usersApi.disable(suspendTarget.id);
      else await usersApi.enable(suspendTarget.id);
      addToast({ type: 'success', message: `${suspendTarget.name} ${disabling ? 'disabled — signed out everywhere' : 're-enabled'}` });
      setConfirmTarget(null);
      void fetchUsers();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update user status' });
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(): Promise<void> {
    if (!removeTarget) return;
    setBusy(true);
    try {
      await usersApi.remove(removeTarget.id);
      addToast({ type: 'success', message: `${removeTarget.name} was removed` });
      setConfirmTarget(null);
      void fetchUsers();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to remove user' });
    } finally {
      setBusy(false);
    }
  }

  async function handleResetPassword(): Promise<void> {
    if (confirmTarget?.kind !== 'reset') return;
    setBusy(true);
    try {
      await usersApi.resetPassword(confirmTarget.id, crypto.randomUUID().slice(0, 12));
      addToast({ type: 'success', message: 'Password reset email sent' });
      setConfirmTarget(null);
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to reset password' });
    } finally {
      setBusy(false);
    }
  }

  const columns: Column<User>[] = [
    {
      key: 'name',
      header: 'Name',
      sortable: true,
      render: (u) => (
        <button className={styles.nameCell} onClick={() => setDetailUser(u)}>
          <Avatar initials={u.avatarInitials} color={u.avatarColor} size="sm" name={u.name} online={u.isOnline} />
          <div className={styles.nameMeta}>
            <span className={styles.nameText}>{u.name}</span>
            <span className={styles.emailText}>{u.email}</span>
          </div>
        </button>
      ),
    },
    ...(isAdmin ? [{ key: 'department' as const, header: 'Department', render: (u: User) => getDeptName(u.departmentId) }] : []),
    { key: 'role', header: 'Role', sortable: true, render: (u) => formatRole(u.role) },
    { key: 'status', header: 'Status', render: (u) => <UserStatusBadge status={u.status} /> },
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
                  { label: 'Reset Password', onClick: () => setConfirmTarget({ kind: 'reset', id: u.id }) },
                  { label: u.status === 'active' ? 'Disable User' : 'Enable User', onClick: () => setConfirmTarget({ kind: 'suspend', id: u.id }), dividerAfter: true },
                  { label: 'Remove User…', variant: 'danger' as const, onClick: () => setConfirmTarget({ kind: 'remove', id: u.id }) },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <PageWrapper
      title="Users"
      subtitle="Manage user accounts, roles, and permissions"
      actions={isAdmin ? <Button leftIcon={<UserPlus size={16} />} onClick={addModal.open}>Add User</Button> : undefined}
    >
      <div className={styles.toolbar}>
        <Input placeholder="Search by name or email…" leftIcon={<Search size={15} />} value={search} onChange={(e) => updateFilters({ search: e.target.value })} wrapperClassName={styles.searchWrap} />
        {isAdmin && <Select options={deptOptions} value={deptFilter} onChange={(e) => updateFilters({ dept: e.target.value })} wrapperClassName={styles.filterSelect} />}
        <Select options={roleOptions} value={roleFilter} onChange={(e) => updateFilters({ role: e.target.value })} wrapperClassName={styles.filterSelect} />
        <Select options={statusOptions} value={statusFilter} onChange={(e) => updateFilters({ status: e.target.value })} wrapperClassName={styles.filterSelect} />
      </div>

      <DataTable<User>
        columns={columns}
        data={users}
        keyExtractor={(u) => u.id}
        pageSize={PAGE_LIMIT}
        emptyState={
          loading
            ? <EmptyState title="Loading users…" description="Please wait." />
            : <EmptyState title="No users found" description={search ? 'Try adjusting your search.' : 'No users have been added yet.'} />
        }
      />

      <UserDetailModal user={detailUser} onClose={() => setDetailUser(null)} getDeptName={getDeptName} />
      <AddUserModal isOpen={addModal.isOpen} onClose={addModal.close} onSuccess={() => void fetchUsers()} />

      <EditUserAccessModal user={accessUser} departments={departments} onClose={() => setAccessUser(null)} onSaved={() => void fetchUsers()} />
      <RemoveUserDialog user={removeTarget} loading={busy} onClose={() => setConfirmTarget(null)} onConfirm={() => void handleRemove()} />

      <ConfirmDialog
        isOpen={confirmTarget?.kind === 'suspend' || confirmTarget?.kind === 'reset'}
        onClose={() => setConfirmTarget(null)}
        loading={busy}
        onConfirm={() => {
          if (confirmTarget?.kind === 'suspend') void handleToggleDisabled();
          if (confirmTarget?.kind === 'reset') void handleResetPassword();
        }}
        title={
          confirmTarget?.kind === 'reset'
            ? 'Reset Password'
            : suspendTarget?.status === 'active' ? 'Disable user?' : 'Enable user?'
        }
        description={
          confirmTarget?.kind === 'reset'
            ? 'Send a password reset email to this user?'
            : suspendTarget?.status === 'active'
              ? `${suspendTarget?.name} will be signed out everywhere and won't be able to sign in until re-enabled. Their tickets, department and history stay as they are.`
              : `${suspendTarget?.name} will be able to sign in again.`
        }
        confirmLabel={
          confirmTarget?.kind === 'reset'
            ? 'Send Reset Email'
            : suspendTarget?.status === 'active' ? 'Disable user' : 'Enable user'
        }
        danger={confirmTarget?.kind === 'suspend' && suspendTarget?.status === 'active'}
      />
    </PageWrapper>
  );
}
