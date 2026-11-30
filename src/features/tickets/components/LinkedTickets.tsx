import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link2, Plus, Search, Unlink } from 'lucide-react';
import { Button, Input, Modal } from '@/components/ui/index';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useDebounce } from '@/hooks/useDebounce';
import { useToast } from '@/hooks/useToast';
import { ticketsApi } from '@/services/tickets';
import type { Ticket } from '@/types/index';
import { useTicketStore } from '@/store/ticketStore';
import { getDeptById } from '@/mocks/departments';
import { TicketStatusBadge } from './TicketStatusBadge';
import styles from './LinkedTickets.module.css';

interface Props {
  ticket: Ticket;
  canEdit: boolean;
  onChanged: () => void;
}

const shortId = (id: string) => `#${id.slice(0, 8).toUpperCase()}`;
const deptName = (t: Ticket) => getDeptById(t.departmentId)?.name ?? null;

interface LinkedTicket {
  id: string;
  title: string;
  status: Ticket['status'];
  departmentName: string | null;
}

/** Related-ticket links (duplicates, follow-ups, same root cause). Links are two-way. */
export function LinkedTickets({ ticket, canEdit, onChanged }: Props): ReactElement | null {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [unlinkTarget, setUnlinkTarget] = useState<LinkedTicket | null>(null);
  const [busy, setBusy] = useState(false);

  const allTickets = useTicketStore((s) => s.tickets);
  const linked: LinkedTicket[] = ticket.linkedTicketIds.map((id) => {
    const t = allTickets.find((x) => x.id === id);
    return t
      ? { id, title: t.title, status: t.status, departmentName: deptName(t) }
      : { id, title: shortId(id), status: 'open' as const, departmentName: null };
  });

  if (!linked.length && !canEdit) return null;

  async function handleUnlink() {
    if (!unlinkTarget) return;
    setBusy(true);
    try {
      await ticketsApi.unlink(ticket.id, unlinkTarget.id);
      toast({ type: 'success', message: 'Tickets unlinked.' });
      setUnlinkTarget(null);
      onChanged();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to unlink.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.section}>
      <div className={styles.header}>
        <h4 className={styles.title}>Linked tickets {linked.length > 0 && <span className={styles.count}>{linked.length}</span>}</h4>
        {canEdit && (
          <Button size="sm" variant="ghost" leftIcon={<Plus size={13} />} onClick={() => setPickerOpen(true)}>
            Link ticket
          </Button>
        )}
      </div>
      {!linked.length ? (
        <p className={styles.empty}>No linked tickets. Link duplicates, follow-ups or tickets with the same root cause.</p>
      ) : (
        <ul className={styles.list}>
          {linked.map((lt) => (
            <li key={lt.id} className={styles.item}>
              <button type="button" className={styles.itemMain} onClick={() => navigate(`/tickets/${lt.id}`)}>
                <Link2 size={13} aria-hidden="true" className={styles.icon} />
                <span className={styles.itemId}>{shortId(lt.id)}</span>
                <span className={styles.itemTitle}>{lt.title}</span>
                {lt.departmentName && <span className={styles.itemDept}>{lt.departmentName}</span>}
              </button>
              <TicketStatusBadge status={lt.status} ticketId={lt.id} readOnly />
              {canEdit && (
                <button type="button" className={styles.unlink} onClick={() => setUnlinkTarget(lt)} aria-label={`Unlink ${lt.title}`} title="Unlink">
                  <Unlink size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <LinkTicketModal
        isOpen={pickerOpen}
        ticket={ticket}
        excludeIds={[ticket.id, ...linked.map((l) => l.id)]}
        onClose={() => setPickerOpen(false)}
        onLinked={onChanged}
      />
      <ConfirmDialog
        isOpen={!!unlinkTarget}
        onClose={() => setUnlinkTarget(null)}
        onConfirm={handleUnlink}
        loading={busy}
        title="Unlink tickets?"
        description={`“${unlinkTarget?.title}” will no longer be linked to this ticket (the link is removed from both tickets).`}
        confirmLabel="Unlink"
        danger
      />
    </div>
  );
}

interface PickerProps {
  isOpen: boolean;
  ticket: Ticket;
  excludeIds: string[];
  onClose: () => void;
  onLinked: () => void;
}

function LinkTicketModal({ isOpen, ticket, excludeIds, onClose, onLinked }: PickerProps): ReactElement {
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 300);
  const [results, setResults] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [saving, setSaving] = useState(false);
  const excludeKey = excludeIds.join(',');

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setSelected(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    ticketsApi
      .list({ search: debounced.trim().replace(/^#/, "") || undefined, limit: 15 })
      .then((res) => {
        if (cancelled) return;
        const exclude = new Set(excludeKey.split(','));
        setResults(res.data.filter((t) => !exclude.has(t.id)));
      })
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [isOpen, debounced, excludeKey]);

  async function handleLink() {
    if (!selected) return;
    setSaving(true);
    try {
      await ticketsApi.link(ticket.id, selected.id);
      toast({ type: 'success', message: `Linked to ${shortId(selected.id)}.` });
      onLinked();
      onClose();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to link tickets.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Link a related ticket"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleLink} disabled={!selected} loading={saving}>Link ticket</Button>
        </>
      }
    >
      <Input
        placeholder="Search by title or ticket ID…"
        leftIcon={<Search size={15} />}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoFocus
      />
      <ul className={styles.results} role="listbox" aria-label="Tickets">
        {loading && !results.length && <li className={styles.empty}>Searching…</li>}
        {!loading && !results.length && <li className={styles.empty}>No tickets found.</li>}
        {results.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              role="option"
              aria-selected={selected?.id === t.id}
              className={`${styles.result} ${selected?.id === t.id ? styles.resultOn : ''}`}
              onClick={() => setSelected(t)}
            >
              <span className={styles.itemId}>{shortId(t.id)}</span>
              <span className={styles.itemTitle}>{t.title}</span>
              {deptName(t) && <span className={styles.itemDept}>{deptName(t)}</span>}
              <TicketStatusBadge status={t.status} ticketId={t.id} readOnly />
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
