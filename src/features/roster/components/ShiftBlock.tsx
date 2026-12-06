import { X } from 'lucide-react';
import type { Shift, User } from '@/types/index';
import { Avatar } from '@/components/ui/index';
import { cn } from '@/lib/cn';

interface ShiftBlockProps {
  shift: Shift;
  user: User;
  /** Opens the shift for editing; omitted for people who can't manage the roster. */
  onEdit?: (shift: Shift) => void;
  /** Asks to remove the shift; omitted for people who can't manage the roster. */
  onDelete?: (id: string) => void;
  /** Single-line chip for the month grid. */
  compact?: boolean;
}

export function ShiftBlock({ shift, user, onEdit, onDelete, compact = false }: ShiftBlockProps) {
  const firstName = user.name.split(' ')[0];
  const editable = !!onEdit;

  return (
    <div
      className={cn(
        'group/block relative flex items-start gap-2 overflow-hidden rounded-md border border-transparent transition-shadow duration-100 ease-ui hover:shadow-(--shadow-sm)',
        compact ? 'mb-1 items-center gap-1 py-0.5 px-1.5' : 'mb-2 p-2',
        editable && 'cursor-pointer',
      )}
      style={{ background: `${user.avatarColor}22`, borderColor: `${user.avatarColor}44` }}
      onClick={editable ? () => onEdit(shift) : undefined}
      onKeyDown={editable ? (e) => (e.key === 'Enter' || e.key === ' ') && onEdit(shift) : undefined}
      role={editable ? 'button' : undefined}
      tabIndex={editable ? 0 : undefined}
      title={`${user.name} · ${shift.startTime}–${shift.endTime}`}
      aria-label={editable ? `Edit ${user.name}'s ${shift.startTime}–${shift.endTime} shift` : undefined}
    >
      {compact ? (
        <span className="min-w-0 flex-1 truncate text-[11px] leading-tight text-text-primary">
          <span className="font-semibold">{firstName}</span>{' '}
          <span className="text-text-secondary">{shift.startTime}–{shift.endTime}</span>
        </span>
      ) : (
        <>
          <Avatar initials={user.avatarInitials} color={user.avatarColor} size="xs" name={user.name} />
          <div className="flex-1 min-w-0">
            <div className="text-xs font-semibold text-text-primary whitespace-nowrap overflow-hidden text-ellipsis leading-tight">{firstName}</div>
            <div className="text-[11px] text-text-secondary mt-0.5">{shift.startTime}–{shift.endTime}</div>
          </div>
        </>
      )}
      {onDelete && (
        <button
          className={cn(
            'absolute hidden items-center justify-center border-0 bg-[rgba(0_0_0/0.15)] text-text-primary rounded-sm cursor-pointer text-[11px] leading-none p-0 group-hover/block:flex group-focus-within/block:flex',
            compact ? 'top-0.5 right-0.5 w-3.5 h-3.5' : 'top-1 right-1 w-4.5 h-4.5',
          )}
          onClick={(e) => { e.stopPropagation(); onDelete(shift.id); }}
          aria-label={`Remove shift for ${user.name}`}
          type="button"
        >
          <X size={10} />
        </button>
      )}
    </div>
  );
}
