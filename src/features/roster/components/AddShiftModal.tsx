import { useState } from 'react';
import type { Shift } from '../../../types/index';
import { USERS } from '../../../mocks/users';
import { Modal, Button } from '../../../components/ui/index';

const LABEL_CLASS = 'mb-1 block text-xs font-medium text-text-secondary';
const INPUT_CLASS =
  'w-full rounded-md border border-border-default bg-bg-subtle px-3 py-2 text-sm text-text-primary outline-none';

interface AddShiftModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (shift: Omit<Shift, 'id'>) => void;
  departmentId: string;
}

const EMPTY_SHIFT_FORM = { userId: '', date: '', startTime: '09:00', endTime: '17:00', error: '' };

export function AddShiftModal({ isOpen, onClose, onAdd, departmentId }: AddShiftModalProps) {
  const [members, setMembers] = useState<User[]>([]);
  const [form, setForm] = useState(EMPTY_SHIFT_FORM);
  const { userId, date, startTime, endTime, error } = form;

  useEffect(() => {
    if (!isOpen) return;
    void usersApi.list({ departmentId, limit: 200 }).then((res) => setMembers(res.data));
  }, [isOpen, departmentId]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !date || !startTime || !endTime) {
      setForm((f) => ({ ...f, error: 'All fields are required.' }));
      return;
    }
    if (startTime >= endTime) {
      setForm((f) => ({ ...f, error: 'End time must be after start time.' }));
      return;
    }
    onAdd({ userId, departmentId, date, startTime, endTime });
    setForm(EMPTY_SHIFT_FORM);
    onClose();
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Add Shift" footer={
      <div className="flex gap-2 justify-end">
        <Button variant="ghost" onClick={onClose} type="button">Cancel</Button>
        <Button variant="primary" type="submit" form="add-shift-form">Add Shift</Button>
      </div>
    }>
      <form className="flex flex-col gap-4" id="add-shift-form" onSubmit={handleSubmit}>
        <div>
          <label className={LABEL_CLASS}>Team Member</label>
          <select className={INPUT_CLASS} value={userId} onChange={(e) => setUserId(e.target.value)}>
            {deptUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
        <div>
          <label className={LABEL_CLASS}>Date</label>
          <input className={INPUT_CLASS} type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL_CLASS}>Start Time</label>
            <input className={INPUT_CLASS} type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
          </div>
          <div>
            <label className={LABEL_CLASS}>End Time</label>
            <input className={INPUT_CLASS} type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} required />
          </div>
        </div>
        {error && <p className="m-0 text-error text-xs">{error}</p>}
      </form>
    </Modal>
  );
}
