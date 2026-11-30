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

export function AddShiftModal({ isOpen, onClose, onAdd, departmentId }: AddShiftModalProps) {
  const deptUsers = USERS.filter((u) => u.departmentId === departmentId);
  const [userId, setUserId] = useState(deptUsers[0]?.id ?? '');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [error, setError] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !date || !startTime || !endTime) {
      setError('All fields are required.');
      return;
    }
    if (startTime >= endTime) {
      setError('End time must be after start time.');
      return;
    }
    onAdd({ userId, departmentId, date, startTime, endTime });
    setDate('');
    setStartTime('09:00');
    setEndTime('17:00');
    setError('');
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
