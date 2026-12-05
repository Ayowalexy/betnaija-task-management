import type { ReactElement } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Mail } from 'lucide-react';
import { Modal, Button, Input, Select } from '@/components/ui/index';
import { useToast } from '@/hooks/useToast';
import { usersApi } from '@/api/users';
import { DEPARTMENTLESS_ROLES } from '@/lib/roles';
import type { Department } from '@/types/index';
import { createUserSchema } from '../schemas';
import type { CreateUserFormData } from '../schemas';

interface AddUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  departments: Department[];
  onSuccess?: () => void;
}

const roleOptions = [
  { value: 'team_member', label: 'Team Member' },
  { value: 'dept_head', label: 'Department Head' },
  { value: 'root_admin', label: 'Root Admin' },
  { value: 'analyst', label: 'Insights Analyst — read-only reports & analytics' },
];

export function AddUserModal({ isOpen, onClose, departments, onSuccess }: AddUserModalProps): ReactElement {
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
  const departmentless = DEPARTMENTLESS_ROLES.includes(selectedRole);

  function handleClose(): void {
    reset();
    onClose();
  }

  async function onSubmit(data: CreateUserFormData): Promise<void> {
    try {
      // The server generates the temporary password and emails it with the invitation;
      // signing in with it takes the person through the emailed-code setup flow.
      const created = await usersApi.create({
        name: data.name.trim(),
        email: data.email.trim(),
        role: data.role,
        departmentId: departmentless ? null : data.departmentId || null,
      });
      if (created.emailed === false) {
        toast({ type: 'warning', message: `${created.name} was added, but the invitation email could not be sent. Check the SMTP settings, then use Reset Password to resend.` });
      } else {
        toast({ type: 'success', message: `${created.name} was invited — a setup email is on its way to ${created.email}.` });
      }
      reset();
      onSuccess?.();
      onClose();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to create user' });
    }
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
      <form id="add-user-form" onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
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
          placeholder={departmentless ? 'Not applicable — organisation-wide role' : 'Select a department'}
          options={departments.map((d) => ({ value: d.id, label: d.name }))}
          disabled={departmentless}
          error={errors.departmentId?.message}
          {...register('departmentId')}
        />
        <p className="flex items-start gap-2 rounded-md bg-bg-subtle px-3 py-2.5 text-xs leading-relaxed text-text-secondary">
          <Mail size={14} className="mt-px shrink-0 text-text-tertiary" aria-hidden="true" />
          They'll get an email with a temporary password. On first sign-in they confirm their email with a code and choose their own password.
        </p>
      </form>
    </Modal>
  );
}
