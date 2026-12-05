import { cn } from '@/lib/cn';
import { useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link2, Plus, Search, Unlink } from 'lucide-react';
import { Button, Input, Modal } from '@/components/ui/index';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useDebounce } from '@/hooks/useDebounce';
import { useToast } from '@/hooks/useToast';
import { useLinkTicket, useTickets, useUnlinkTicket } from '@/queries/tickets';
import type { Ticket, LinkedTicket } from '@/types/index';
import { TicketStatusBadge } from './TicketStatusBadge';

interface Props {
  ticket: Ticket;
  canEdit: boolean;
}

const shortId = (id: string) => `#${id.slice(0, 8).toUpperCase()}`;

/** Related-ticket links (duplicates, follow-ups, same root cause). Links are two-way. */
export function LinkedTickets({ ticket, canEdit }: Props): ReactElement | null {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [unlinkTarget, setUnlinkTarget] = useState<LinkedTicket | null>(null);
  const unlink = useUnlinkTicket();

  // GET /tickets/:id returns the linked tickets (both link directions) with their details.
  const linked: LinkedTicket[] = ticket.linkedTickets
    ?? ticket.linkedTicketIds.map((id) => ({ id, title: shortId(id), status: 'open' as const, departmentName: null }));

  if (!linked.length && !canEdit) return null;

  function handleUnlink() {
    if (!unlinkTarget) return;
    unlink.mutate(
      { id: ticket.id, linkedTicketId: unlinkTarget.id },
      {
        onSuccess: () => {
          toast({ type: 'success', message: 'Tickets unlinked.' });
          setUnlinkTarget(null);
        },
        onError: (err) => toast({ type: 'error', message: err.message || 'Failed to unlink.' }),
      },
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h4 className="m-0 flex items-center gap-2 text-xs font-semibold text-text-secondary uppercase tracking-wide">Linked tickets {linked.length > 0 && <span className="py-0 px-1.5 rounded-full bg-bg-muted text-text-secondary">{linked.length}</span>}</h4>
        {canEdit && (
          <Button size="sm" variant="ghost" leftIcon={<Plus size={13} />} onClick={() => setPickerOpen(true)}>
            Link ticket
          </Button>
        )}
      </div>
      {!linked.length ? (
        <p className="m-0 py-2 px-0 text-sm text-text-tertiary list-none">No linked tickets. Link duplicates, follow-ups or tickets with the same root cause.</p>
      ) : (
        <ul className="list-none m-0 p-0 flex flex-col gap-1">
          {linked.map((lt) => (
            <li key={lt.id} className="flex items-center gap-2 py-2 px-3 border border-border-default rounded-md">
              <button type="button" className="group/item-main flex-1 min-w-0 flex items-center gap-2 bg-transparent border-0 p-0 cursor-pointer text-left text-text-primary" onClick={() => navigate(`/tickets/${lt.id}`)}>
                <Link2 size={13} aria-hidden="true" className="text-text-tertiary shrink-0" />
                <span className="font-mono text-xs text-text-secondary shrink-0">{shortId(lt.id)}</span>
                <span className="overflow-hidden text-ellipsis whitespace-nowrap text-sm group-hover/item-main:underline">{lt.title}</span>
                {lt.departmentName && <span className="text-xs text-text-tertiary shrink-0">{lt.departmentName}</span>}
              </button>
              <TicketStatusBadge status={lt.status} ticketId={lt.id} readOnly />
              {canEdit && (
                <button type="button" className="inline-flex p-1 border-0 bg-transparent rounded-sm text-text-tertiary cursor-pointer hover:text-error hover:bg-error-bg" onClick={() => setUnlinkTarget(lt)} aria-label={`Unlink ${lt.title}`} title="Unlink">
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
      />
      <ConfirmDialog
        isOpen={!!unlinkTarget}
        onClose={() => !unlink.isPending && setUnlinkTarget(null)}
        onConfirm={handleUnlink}
        loading={unlink.isPending}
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
}

function LinkTicketModal({ isOpen, ticket, excludeIds, onClose }: PickerProps): ReactElement {
  const { toast } = useToast();
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 300);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const link = useLinkTicket();
  const saving = link.isPending;
  const excludeKey = excludeIds.join(',');

  // Reset the picker each time it closes.
  useEffect(() => {
    if (isOpen) return;
    setQuery('');
    setSelected(null);
  }, [isOpen]);

  const search = debounced.trim().replace(/^#/, '') || undefined;
  const { data, isPending: loading, isFetching } = useTickets({ search, limit: 15 }, { enabled: isOpen });
  const results = useMemo(() => {
    const exclude = new Set(excludeKey.split(','));
    return (data?.data ?? []).filter((t) => !exclude.has(t.id));
  }, [data, excludeKey]);

  function handleLink() {
    if (!selected) return;
    link.mutate(
      { id: ticket.id, linkedTicketId: selected.id },
      {
        onSuccess: () => {
          toast({ type: 'success', message: `Linked to ${shortId(selected.id)}.` });
          onClose();
        },
        onError: (err) => toast({ type: 'error', message: err.message || 'Failed to link tickets.' }),
      },
    );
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
      <ul className={cn('list-none p-0 max-h-85 overflow-y-auto flex flex-col gap-1 mt-3 transition-opacity', isFetching && !loading && 'opacity-60')} role="listbox" aria-label="Tickets">
        {loading && !results.length && <li className="m-0 py-2 px-0 text-sm text-text-tertiary list-none">Searching…</li>}
        {!loading && !results.length && <li className="m-0 py-2 px-0 text-sm text-text-tertiary list-none">No tickets found.</li>}
        {results.map((t) => (
          <li key={t.id}>
            <button
              type="button"
              role="option"
              aria-selected={selected?.id === t.id}
              className={cn('w-full flex items-center gap-2 py-2 px-3 border border-border-default rounded-md bg-bg-elevated cursor-pointer text-left text-text-primary hover:border-border-strong', selected?.id === t.id && 'border-primary bg-primary-subtle')}
              onClick={() => setSelected(t)}
            >
              <span className="font-mono text-xs text-text-secondary shrink-0">{shortId(t.id)}</span>
              <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap text-sm">{t.title}</span>
              {t.departmentName && <span className="text-xs text-text-tertiary shrink-0">{t.departmentName}</span>}
              <TicketStatusBadge status={t.status} ticketId={t.id} readOnly />
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
