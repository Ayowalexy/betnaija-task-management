import { useEffect, useMemo, useState } from 'react';
import type { Shift } from '@/types/index';
import type { CreateShiftPayload } from '@/api/roster';
import { useUsers } from '@/queries/users';
import { Modal, Button } from '@/components/ui/index';

const LABEL_CLASS = 'mb-1 block text-xs font-medium text-text-secondary';
const INPUT_CLASS =
  'w-full rounded-md border border-border-default bg-bg-subtle px-3 py-2 text-sm text-text-primary outline-none';

interface AddShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Create (no `shift`) or update (`shift` given). Rejects with the backend's message on failure. */
  onSubmit: (payload: CreateShiftPayload) => Promise<void>;
  departmentId: string;
  /** When given, the modal edits this shift instead of adding one. */
  shift?: Shift | null;
  /** Pre-fills the date when adding from a day cell. */
  defaultDate?: string;
}

interface FormState {
  userId: string;
  date: string;
  startTime: string;
  endTime: string;
}

export function AddShiftModal({ isOpen, onClose, onSubmit, departmentId, shift, defaultDate }: AddShiftModalProps) {
  const membersQuery = useUsers({ departmentId, status: 'active', limit: 500 }, { enabled: isOpen && !!departmentId });
  const members = useMemo(
    () => [...(membersQuery.data?.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [membersQuery.data],
  );
  const [form, setForm] = useState<FormState>({ userId: '', date: '', startTime: '09:00', endTime: '17:00' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const isEdit = !!shift;

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setForm(
      shift
        ? { userId: shift.userId, date: shift.date, startTime: shift.startTime, endTime: shift.endTime }
        : { userId: '', date: defaultDate ?? '', startTime: '09:00', endTime: '17:00' },
    );
  }, [isOpen, shift, defaultDate]);

  // Default a new shift to the first member once the list is in.
  const firstMemberId = members[0]?.id;
  useEffect(() => {
    if (isOpen && !shift && firstMemberId) setForm((f) => (f.userId ? f : { ...f, userId: firstMemberId }));
  }, [isOpen, shift, firstMemberId]);

  const membersError = membersQuery.isError ? 'Could not load the team members for this department.' : '';

  // An edited shift may belong to someone no longer in the active list — keep them selectable.
  // Decide on the shift's own assignee (not the form state, which lags a render) so they're never listed twice.
  const options = !shift || members.some((m) => m.id === shift.userId)
    ? members.map((m) => ({ id: m.id, name: m.name }))
    : [{ id: shift.userId, name: shift.userName ?? 'Current assignee' }, ...members.map((m) => ({ id: m.id, name: m.name }))];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const { userId, date, startTime, endTime } = form;
    if (!userId || !date || !startTime || !endTime) {
      setError('All fields are required.');
      return;
    }
    if (startTime >= endTime) {
      setError('End time must be after start time.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSubmit({ userId, departmentId, date, startTime, endTime });
      onClose();
    } catch (err) {
      // Overlaps, non-members, disabled users and department scope are all checked server-side.
      setError(err instanceof Error ? err.message : 'Could not save the shift.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={saving ? () => {} : onClose} title={isEdit ? 'Edit Shift' : 'Add Shift'} footer={
      <div className="flex gap-2 justify-end">
        <Button variant="ghost" onClick={onClose} type="button" disabled={saving}>Cancel</Button>
        <Button variant="primary" type="submit" form="add-shift-form" loading={saving}>{isEdit ? 'Save Changes' : 'Add Shift'}</Button>
      </div>
    }>
      <form className="flex flex-col gap-4" id="add-shift-form" onSubmit={handleSubmit}>
        <div>
          <label className={LABEL_CLASS} htmlFor="shift-user">Team Member</label>
          <select id="shift-user" className={INPUT_CLASS} value={form.userId} onChange={(e) => setForm((f) => ({ ...f, userId: e.target.value }))}>
            {!options.length && <option value="">No active members</option>}
            {options.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
        <div>
          <label className={LABEL_CLASS} htmlFor="shift-date">Date</label>
          <input id="shift-date" className={INPUT_CLASS} type="date" value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS} htmlFor="shift-start">Start Time</label>
            <input id="shift-start" className={INPUT_CLASS} type="time" value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} required />
          </div>
          <div>
            <label className={LABEL_CLASS} htmlFor="shift-end">End Time</label>
            <input id="shift-end" className={INPUT_CLASS} type="time" value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} required />
          </div>
        </div>
        {(error || membersError) && <p className="m-0 text-error text-xs" role="alert">{error || membersError}</p>}
      </form>
    </Modal>
  );
}
