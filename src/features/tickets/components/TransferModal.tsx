import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/index';
import { useToast } from '@/hooks/useToast';
import { useDepartments } from '@/queries/departments';
import { useTransferTicket } from '@/queries/tickets';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketId: string;
  currentDeptId: string;
}

const EMPTY_TRANSFER_FORM = { toDeptId: '', note: '' };

export function TransferModal({ isOpen, onClose, ticketId, currentDeptId }: TransferModalProps) {
  const [form, setForm] = useState(EMPTY_TRANSFER_FORM);
  const { data: departments, isPending: loadingDepts, isError: deptsFailed } = useDepartments({ limit: 100 }, { enabled: isOpen });
  const transfer = useTransferTicket();
  const submitting = transfer.isPending;
  const { toast } = useToast();
  const navigate = useNavigate();

  const otherDepts = (departments?.data ?? []).filter((d) => d.id !== currentDeptId);

  function handleClose() {
    if (submitting) return;
    setForm(EMPTY_TRANSFER_FORM);
    onClose();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.toDeptId) return;
    try {
      await transfer.mutateAsync({ id: ticketId, toDepartmentId: form.toDeptId, note: form.note });
      toast({ type: 'success', message: 'Ticket transferred successfully.' });
      setForm(EMPTY_TRANSFER_FORM);
      onClose();
      // The ticket usually no longer belongs to the department that granted access to whoever
      // just transferred it, so the page may no longer be viewable. Go back to the list.
      navigate('/tickets');
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error && err.message ? err.message : 'Failed to transfer ticket.' });
    }
  }

  const footer = (
    <>
      <Button variant="secondary" onClick={handleClose} disabled={submitting}>Cancel</Button>
      <Button type="submit" form="transfer-form" loading={submitting} disabled={!form.toDeptId}>Transfer</Button>
    </>
  );

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Transfer Ticket" size="sm" footer={footer}>
      <form id="transfer-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-text-primary" htmlFor="transfer-dept">Transfer to Department *</label>
          <select
            id="transfer-dept"
            className="py-2 px-3 border border-border-default rounded-md text-sm bg-bg-elevated text-text-primary transition-colors duration-100 ease-ui h-9.5 focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus)"
            value={form.toDeptId}
            onChange={(e) => setForm((f) => ({ ...f, toDeptId: e.target.value }))}
            required
          >
            <option value="">
              {deptsFailed ? 'Could not load departments' : loadingDepts ? 'Loading departments…' : 'Select department…'}
            </option>
            {otherDepts.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-text-primary" htmlFor="transfer-note">Transfer Note</label>
          <textarea
            id="transfer-note"
            className="p-3 border border-border-default rounded-md text-sm font-[inherit] bg-bg-elevated text-text-primary resize-y transition-colors duration-100 ease-ui focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus)"
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            placeholder="Reason for transfer (optional)…"
            rows={3}
          />
        </div>
      </form>
    </Modal>
  );
}
