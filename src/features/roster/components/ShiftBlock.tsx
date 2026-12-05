import { X } from 'lucide-react';
import type { Shift, User } from '../../../types/index';
import { Avatar } from '../../../components/ui/index';

interface ShiftBlockProps {
  shift: Shift;
  user: User;
  /** Omitted for read-only views (team members' My Shifts). */
  onDelete?: (id: string) => void;
}

export function ShiftBlock({ shift, user, onDelete }: ShiftBlockProps) {
  return (
    <div
      className="group/block rounded-md p-2 flex items-start gap-2 relative border border-transparent transition-shadow duration-100 ease-ui overflow-hidden hover:shadow-(--shadow-sm) mb-2"
      style={{ background: `${user.avatarColor}22`, borderColor: `${user.avatarColor}44` }}
    >
      <Avatar initials={user.avatarInitials} color={user.avatarColor} size="xs" name={user.name} />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold text-text-primary whitespace-nowrap overflow-hidden text-ellipsis leading-tight">{user.name.split(' ')[0]}</div>
        <div className="text-[11px] text-text-secondary mt-0.5">{shift.startTime}–{shift.endTime}</div>
      </div>
      {onDelete && (
      <button
        className="absolute top-1 right-1 hidden items-center justify-center w-4.5 h-4.5 border-0 bg-[rgba(0_0_0/0.15)] text-text-primary rounded-sm cursor-pointer text-[11px] leading-none p-0 group-hover/block:flex"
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
