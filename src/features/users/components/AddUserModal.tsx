import { useUserStore } from '@/store/userStore';
import { recordAudit } from '@/store/auditStore';
import type { User } from '@/types/index';
import type { ReactElement } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '../../../components/ui/index.js';
import { Button } from '../../../components/ui/index.js';
import { Input } from '../../../components/ui/index.js';
import { Select } from '../../../components/ui/index.js';
import { useToast } from '../../../hooks/useToast.js';
import { DEPARTMENTS } from '../../../mocks/departments.js';
import { createUserSchema } from '../schemas.js';
import type { CreateUserFormData } from '../schemas.js';
import styles from './AddUserModal.module.css';

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const roleOptions = [
  { value: 'team_member', label: 'Team Member' },
  { value: 'dept_head', label: 'Department Head' },
  { value: 'root_admin', label: 'Root Admin' },
  { value: 'analyst', label: 'Insights Analyst — read-only reports & analytics' },
];

const COLORS = ['#4F6EF7', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#0ea5e9'];

const deptOptions = DEPARTMENTS.map((d) => ({ value: d.id, label: d.name }));

export function AddUserModal({ isOpen, onClose }: AddUserModalProps): ReactElement {
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: '', email: '', role: 'team_member', departmentId: '' },
  });

  const selectedRole = useWatch({ control, name: 'role' });
  // Root admins and analysts work across the whole organisation, not inside one department.
  const isRootAdmin = selectedRole === 'root_admin' || selectedRole === 'analyst';

  function handleClose(): void {
    reset();
    onClose();
  }

  function onSubmit(data: CreateUserFormData): void {
    const users = useUserStore.getState().users;
    if (users.some((u) => u.email.toLowerCase() === data.email.toLowerCase())) {
      toast({ type: 'error', message: 'A user with this email already exists.' });
      return;
    }
    const parts = data.name.trim().split(/\s+/);
    const user: User = {
      id: `u-${Date.now().toString(36)}`,
      name: data.name.trim(),
      email: data.email,
      role: data.role,
      departmentId: isRootAdmin ? null : data.departmentId,
      status: 'active',
      avatarInitials: (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : parts[0].slice(0, 2)).toUpperCase(),
      avatarColor: COLORS[users.length % COLORS.length],
      joinDate: new Date().toISOString(),
      lastLogin: null,
      isOnline: false,
      isFirstLogin: true,
      notificationPrefs: { email: true, teams: false, whatsapp: false },
    };
    useUserStore.getState().addUser(user);
    recordAudit({ action: 'create', entityType: 'user', entityId: user.id, body: { name: user.name, email: user.email, role: user.role } });
    toast({ type: 'success', message: 'User added' });
    handleClose();
  }

  const footer = (
    <>
      <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
        Cancel
      </Button>
      <Button type="submit" form="add-user-form" loading={isSubmitting}>
        Add User
      </Button>
    </>
  );

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Add User" size="md" footer={footer}>
      <form id="add-user-form" onSubmit={handleSubmit(onSubmit)} className={styles.form} noValidate>
        <Input
          label="Full Name"
          placeholder="e.g. Amaka Osei"
          error={errors.name?.message}
          {...register('name')}
        />
        <Input
          label="Email Address"
          type="email"
          placeholder="user@bet9ja.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Select
          label="Role"
          options={roleOptions}
          error={errors.role?.message}
          {...register('role')}
        />
        <Select
          label="Department"
          placeholder={isRootAdmin ? 'Not applicable — organisation-wide role' : 'Select a department'}
          options={deptOptions}
          disabled={isRootAdmin}
          error={errors.departmentId?.message}
          {...register('departmentId')}
        />
      </form>
    </Modal>
  );
}
