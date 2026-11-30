import React, { useState } from 'react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/index';
import { useTicketStore } from '../../../store/ticketStore';
import { useAuthStore } from '../../../store/authStore';
import { useToast } from '../../../hooks/useToast';
import { DEPARTMENTS } from '../../../mocks/departments';

interface TransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketId: string;
  currentDeptId: string;
}

export function TransferModal({ isOpen, onClose, ticketId, currentDeptId }: TransferModalProps) {
  const [toDeptId, setToDeptId] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const transferTicket = useTicketStore((s) => s.transferTicket);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();

  const otherDepts = DEPARTMENTS.filter((d) => d.id !== currentDeptId);

  function handleClose() {
    setToDeptId('');
    setNote('');
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!toDeptId || !currentUser) return;
    setLoading(true);
    transferTicket(ticketId, toDeptId, note, currentUser.id);
    toast({ type: 'success', message: 'Ticket transferred successfully.' });
    setLoading(false);
    handleClose();
  }

  const footer = (
    <>
      <Button variant="secondary" onClick={handleClose} disabled={loading}>Cancel</Button>
      <Button type="submit" form="transfer-form" loading={loading} disabled={!toDeptId}>Transfer</Button>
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
            value={toDeptId}
            onChange={(e) => setToDeptId(e.target.value)}
            required
          >
            <option value="">Select department…</option>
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
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Reason for transfer (optional)…"
            rows={3}
          />
        </div>
      </form>
    </Modal>
  );
}
