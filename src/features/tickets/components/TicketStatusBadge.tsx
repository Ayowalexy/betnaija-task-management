import { cn } from '@/lib/cn';
import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';
import type { TicketStatus } from '@/types/index';
import { STATUS_TRANSITIONS } from '../types';

const STATUS_CLASSES: Record<TicketStatus, string> = {
  open: 'bg-status-open-bg text-status-open-text',
  in_progress: 'bg-status-in-progress-bg text-status-in-progress-text',
  pending: 'bg-status-pending-bg text-status-pending-text',
  transferred: 'bg-status-transferred-bg text-status-transferred-text',
  escalated: 'bg-status-escalated-bg text-status-escalated-text',
  resolved: 'bg-status-resolved-bg text-status-resolved-text',
  defaulted: 'bg-status-defaulted-bg text-status-defaulted-text',
  closed: 'bg-status-closed-bg text-status-closed-text',
  rejected: 'bg-status-rejected-bg text-status-rejected-text',
};

const STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Open',
  in_progress: 'In Progress',
  pending: 'Pending',
  transferred: 'Transferred',
  escalated: 'Escalated',
  resolved: 'Resolved',
  defaulted: 'Defaulted',
  closed: 'Closed',
  rejected: 'Rejected',
};

interface TicketStatusBadgeProps {
  status: TicketStatus;
  ticketId: string;
  onChange?: (newStatus: TicketStatus) => void;
  readOnly?: boolean;
  /** Restricts the menu to these statuses (e.g. what the current user may do); defaults to every allowed move. */
  options?: TicketStatus[];
}

export function TicketStatusBadge({
  status,
  ticketId: _ticketId,
  onChange,
  readOnly = false,
  options,
}: TicketStatusBadgeProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const transitions = options ? STATUS_TRANSITIONS[status].filter((s) => options.includes(s)) : STATUS_TRANSITIONS[status];
  const canChange = !readOnly && transitions.length > 0 && !!onChange;

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  function handleSelect(next: TicketStatus) {
    setOpen(false);
    onChange?.(next);
  }

  return (
    <div className="relative inline-flex" ref={ref}>
      <button
        type="button"
        className={cn('inline-flex items-center gap-1 py-[3px] px-2 rounded-full text-xs font-medium border-0 whitespace-nowrap tracking-wide transition-opacity duration-100 ease-ui enabled:hover:opacity-85', STATUS_CLASSES[status], canChange ? 'cursor-pointer' : 'cursor-default')}
        onClick={() => canChange && setOpen((v) => !v)}
        aria-haspopup={canChange ? 'listbox' : undefined}
        aria-expanded={canChange ? open : undefined}
        disabled={!canChange}
      >
        <span className="size-1.5 shrink-0 rounded-full bg-current opacity-70" aria-hidden="true" />
        {STATUS_LABELS[status]}
        {canChange && <ChevronDown size={12} className="opacity-70 ml-1" aria-hidden="true" />}
      </button>
      {open && canChange && (
        <div className="absolute top-[calc(100%_+_var(--space-1))] left-0 z-(--z-dropdown) bg-bg-elevated border border-border-default rounded-md shadow-(--shadow-md) min-w-40 p-1 flex flex-col gap-0.5" role="listbox" aria-label="Change status">
          {transitions.map((s) => (
            <button
              key={s}
              type="button"
              role="option"
              className={cn('flex items-center gap-2 py-2 px-3 rounded-sm border-0 bg-transparent text-sm font-medium cursor-pointer text-left w-full transition-colors duration-100 ease-ui hover:bg-bg-subtle', STATUS_CLASSES[s])}
              onClick={() => handleSelect(s)}
            >
              <span className="size-1.5 shrink-0 rounded-full bg-current opacity-70" aria-hidden="true" />
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
