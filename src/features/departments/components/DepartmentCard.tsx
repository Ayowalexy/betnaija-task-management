import { cn } from '@/lib/cn';
import type { ReactElement } from 'react';
import type { Department } from '@/types/index';
import { Avatar } from '@/components/ui/index';
import { useUserStore } from '@/store/userStore';
import { Building2, Users, Ticket } from 'lucide-react';

interface DepartmentCardProps {
  department: Department;
  onClick: (id: string) => void;
}

function formatSlaTime(ms: number): string {
  const totalMinutes = Math.round(ms / (1000 * 60));
  if (totalMinutes < 60) return `${totalMinutes} min`;
  const hours = totalMinutes / 60;
  if (Number.isInteger(hours)) return `${hours}h`;
  return `${hours}h`;
}

export function DepartmentCard({ department, onClick }: DepartmentCardProps): ReactElement {
  const isRoster = department.routing === 'roster_based';
  const routingLabel = isRoster ? 'Roster-Based' : 'All-Notify';
  const iconClass = isRoster ? 'bg-[#f5f3ff] text-[#7c3aed]' : 'bg-[#eff6ff] text-[#2563eb]';
  const badgeClass = isRoster ? 'bg-[#f5f3ff] text-[#7c3aed]' : 'bg-[#eff6ff] text-[#2563eb]';
  // memberIds here are the department's people, head included (see DepartmentsPage).
  const totalMembers = department.memberIds.length;
  const head = useUserStore((s) => s.users.find((u) => u.id === department.headId)) ?? null;

  return (
    <button
      type="button"
      className="flex flex-col bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm) cursor-pointer text-left w-full p-0 overflow-hidden transition-[box-shadow,border-color,transform,translate,scale,rotate] duration-150 ease-ui hover:shadow-(--shadow-md) hover:border-border-strong hover:scale-101 focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-2"
      onClick={() => onClick(department.id)}
      aria-label={`Open ${department.name} department`}
    >
      {/* Top section */}
      <div className="flex flex-col gap-3 pt-5 pb-4 px-5">
        <div className="flex items-start justify-between gap-3">
          <div className={cn('w-11 h-11 rounded-md flex items-center justify-center shrink-0', iconClass)}>
            <Building2 size={22} />
          </div>
        </div>

        <div className="flex flex-col gap-1 flex-1 min-w-0">
          <h3 className="text-lg font-bold text-text-primary m-0 leading-tight tracking-tight whitespace-nowrap overflow-hidden text-ellipsis">{department.name}</h3>
          <p className="text-sm text-text-tertiary m-0 leading-relaxed overflow-hidden line-clamp-2">{department.description}</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="flex items-center gap-4 py-3 px-5 bg-bg-subtle border-t border-t-border-default border-b border-b-border-default">
        <span className="flex items-center gap-1 text-xs text-text-secondary font-medium [&_svg]:text-text-tertiary [&_svg]:shrink-0">
          <Users size={13} />
          {totalMembers} {totalMembers === 1 ? 'member' : 'members'}
        </span>
        <span className="w-px h-3.5 bg-border-default shrink-0" aria-hidden="true" />
        <span className="flex items-center gap-1 text-xs text-text-secondary font-medium [&_svg]:text-text-tertiary [&_svg]:shrink-0">
          <Ticket size={13} />
          {department.activeTicketCount} tickets
        </span>
        <span className="w-px h-3.5 bg-border-default shrink-0" aria-hidden="true" />
        <span className={cn('inline-flex items-center gap-1 py-0.5 px-2 rounded-full text-xs font-semibold whitespace-nowrap', badgeClass)}>
          {routingLabel}
        </span>
      </div>

      {/* Bottom section */}
      <div className="flex flex-col gap-3 pt-4 pb-5 px-5">
        {head && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider mr-auto">Head</span>
            <Avatar
              initials={head.avatarInitials}
              color={head.avatarColor}
              size="xs"
              name={head.name}
            />
            <span className="text-sm font-medium text-text-primary">{head.name}</span>
          </div>
        )}

        <div className="grid grid-cols-[1fr_1fr] gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-text-tertiary uppercase tracking-wide font-medium">Response SLA</span>
            <span className="text-sm font-semibold text-text-primary">{formatSlaTime(department.sla.responseTimeMs)}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-text-tertiary uppercase tracking-wide font-medium">Resolution SLA</span>
            <span className="text-sm font-semibold text-text-primary">{formatSlaTime(department.sla.resolutionTimeMs)}</span>
          </div>
        </div>
      </div>
    </button>
  );
}
