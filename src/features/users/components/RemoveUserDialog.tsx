import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { Button, Input, Modal } from '@/components/ui/index.js';
import type { User } from '@/types/index.js';

interface Props {
  user: User | null;
  loading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Permanent removal — the admin must type the user's email to confirm. */
export function RemoveUserDialog({ user, loading, onClose, onConfirm }: Props): ReactElement | null {
  const [typed, setTyped] = useState('');
  useEffect(() => setTyped(''), [user?.id]);
  if (!user) return null;
  const matches = typed.trim().toLowerCase() === user.email.toLowerCase();

  return (
    <Modal
      isOpen
      onClose={onClose}
      title={`Remove ${user.name}?`}
      size="sm"
      closeOnBackdrop={!loading}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm} disabled={!matches} loading={loading}>Remove permanently</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-sm text-text-secondary leading-relaxed [&_p]:m-0 [&_ul]:m-0 [&_ul]:pl-5 [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-0.5">
        <p>This permanently removes their account. They can't sign in again and this can't be undone.</p>
        <ul>
          <li>Their login is deleted and active sessions end immediately.</li>
          <li>They're removed from their department, and from department head if they were one.</li>
          <li>Open tickets assigned to them go back to the department queue.</li>
          <li>Their upcoming roster shifts are deleted.</li>
          <li>Tickets, comments and audit history they created are kept.</li>
        </ul>
        <p className="py-2 px-3 rounded-md bg-bg-subtle">
          To pause access instead, use <strong>Disable</strong> — it can be reversed.
        </p>
        <Input
          label={`Type ${user.email} to confirm`}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          autoComplete="off"
          spellCheck={false}
        />
      </div>
    </Modal>
  );
}
