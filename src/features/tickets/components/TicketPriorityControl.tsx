import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import type { TicketPriority } from '@/types/index';
import { PRIORITY_CLASSES, PRIORITY_LABELS, PRIORITY_ORDER, TicketPriorityBadge } from './TicketPriorityBadge';

interface TicketPriorityControlProps {
  priority: TicketPriority;
  /** False while a custom request still needs its first priority. */
  confirmed: boolean;
  /** When false the badge is shown read-only. */
  canChange: boolean;
  onChange: (next: TicketPriority) => void;
}

/**
 * Priority badge that department heads can open. A custom request's first priority can be any
 * level; after that the menu only offers higher levels (the server enforces the same rule).
 */
export function TicketPriorityControl({ priority, confirmed, canChange, onChange }: TicketPriorityControlProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const options = confirmed ? PRIORITY_ORDER.filter((p) => PRIORITY_ORDER.indexOf(p) > PRIORITY_ORDER.indexOf(priority)) : PRIORITY_ORDER;
  const interactive = canChange && options.length > 0;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  if (!interactive) return <TicketPriorityBadge priority={priority} confirmed={confirmed} />;

  return (
    <div className="relative inline-flex" ref={ref}>
      <button
        type="button"
        className={cn(
          'inline-flex items-center gap-1 py-[3px] px-2 rounded-full text-xs font-medium whitespace-nowrap tracking-wide cursor-pointer transition-opacity duration-100 ease-ui hover:opacity-85',
          confirmed ? cn('border-0', PRIORITY_CLASSES[priority]) : 'border border-dashed border-warning-border text-warning-text bg-warning-bg',
        )}
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={confirmed ? `Priority ${PRIORITY_LABELS[priority]}. Raise priority` : 'Set priority'}
      >
        {confirmed ? PRIORITY_LABELS[priority] : 'Set priority'}
        <ChevronDown size={12} className="opacity-70 ml-0.5" aria-hidden="true" />
      </button>
      {open && (
        <div
          className="absolute top-[calc(100%_+_var(--space-1))] left-0 z-(--z-dropdown) bg-bg-elevated border border-border-default rounded-md shadow-(--shadow-md) min-w-44 p-1 flex flex-col gap-0.5"
          role="listbox"
          aria-label={confirmed ? 'Raise priority' : 'Set priority'}
        >
          <p className="px-3 pt-1.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-text-tertiary">
            {confirmed ? 'Raise to' : 'Set priority'}
          </p>
          {options.map((p) => (
            <button
              key={p}
              type="button"
              role="option"
              aria-selected={false}
              className="flex items-center gap-2 py-1.5 px-2 rounded-sm border-0 bg-transparent cursor-pointer text-left w-full transition-colors duration-100 ease-ui hover:bg-bg-subtle"
              onClick={() => {
                setOpen(false);
                onChange(p);
              }}
            >
              <span className={cn('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', PRIORITY_CLASSES[p])}>{PRIORITY_LABELS[p]}</span>
            </button>
          ))}
          {confirmed && <p className="px-3 pt-1 pb-1.5 text-[11px] text-text-tertiary">Priority can only go up.</p>}
        </div>
      )}
    </div>
  );
}
