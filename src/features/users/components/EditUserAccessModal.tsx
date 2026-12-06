import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { Button, Modal, Select } from '@/components/ui/index';
import { useToast } from '@/hooks/useToast';
import { usersApi } from '@/services/users';
import type { Department, User, UserRole } from '@/types/index';
import { DEPARTMENTLESS_ROLES, ROLE_LABELS } from '@/lib/roles';

interface Props {
  user: User | null;
  departments: Department[];
  onClose: () => void;
}

/** Change a user's role and department — e.g. promote someone to Insights Analyst. */
export function EditUserAccessModal({ user, departments, onClose }: Props): ReactElement | null {
  const { toast } = useToast();
  const [role, setRole] = useState<UserRole>('team_member');
  const [departmentId, setDepartmentId] = useState('');
  const [saving, setSaving] = useState(false);
  const userId = user?.id;
  const userRole = user?.role;
  const userDepartmentId = user?.departmentId;

  // Reset the form when a different user is opened (not on every background refetch).
  useEffect(() => {
    if (!userId || !userRole) return;
    setRole(userRole);
    setDepartmentId(userDepartmentId ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  if (!user) return null;
  const departmentless = DEPARTMENTLESS_ROLES.includes(role);
  const invalid = !departmentless && !departmentId;
  const unchanged = role === user.role && (departmentless || departmentId === (user.departmentId ?? ''));

  async function save() {
    if (!user) return;
    try {
      setSaving(true);
      await usersApi.update(user.id, { role, departmentId: departmentless ? null : departmentId });
      toast({ type: 'success', message: `${user.name} is now ${ROLE_LABELS[role]}.` });
      onClose();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update user' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Edit access — ${user.name}`}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} loading={saving} disabled={invalid || unchanged}>Save</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Select
          label="Role"
          options={(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
        />
        {user.role === 'dept_head' && role !== 'dept_head' && (
          <p className="rounded-md bg-warning-bg px-3 py-2 text-xs text-warning-text">
            {user.name} will stop being head of their department. Pick a new head on the department page.
          </p>
        )}
        <Select
          label="Department"
          placeholder={departmentless ? 'Not applicable — organisation-wide role' : 'Select a department'}
          options={departments.map((d) => ({ value: d.id, label: d.name }))}
          value={departmentless ? '' : departmentId}
          onChange={(e) => setDepartmentId(e.target.value)}
          disabled={departmentless}
          error={invalid ? 'Department is required for this role' : undefined}
        />
      </div>
    </Modal>
  );
}
