import React from 'react';
import { format } from 'date-fns';
import type { Ticket } from '../../../types/index';
import { Avatar } from '../../../components/ui/index';
import { SLACountdown } from '../../../components/shared/SLACountdown';
import { getDeptById } from '../../../mocks/departments';
import { getUserById } from '../../../mocks/users';
import { TicketStatusBadge } from './TicketStatusBadge';
import { TicketPriorityBadge } from './TicketPriorityBadge';

interface TicketCardProps {
  ticket: Ticket;
  onClick: () => void;
}

export function TicketCard({ ticket, onClick }: TicketCardProps) {
  const dept = getDeptById(ticket.departmentId);
  const assignee = ticket.assigneeId ? getUserById(ticket.assigneeId) : null;
  const truncatedTitle =
    ticket.title.length > 60 ? `${ticket.title.slice(0, 60)}…` : ticket.title;

  function handleKeyDown(e: React.KeyboardEvent<HTMLElement>) {
    if (e.key === 'Enter' || e.key === ' ') onClick();
  }

  return (
    <article
      className="bg-card-bg border border-card-border rounded-lg p-4 cursor-pointer transition-[box-shadow,transform,translate,scale,rotate] duration-150 ease-ui shadow-(--color-card-shadow) flex flex-col gap-3 hover:shadow-(--color-card-hover-shadow) hover:-translate-y-px focus-visible:outline-2 focus-visible:outline-border-focus focus-visible:outline-offset-2"
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label={`Ticket ${ticket.id}: ${ticket.title}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-text-tertiary bg-bg-subtle rounded-sm py-0.5 px-2 font-mono tracking-wide">#{ticket.id.toUpperCase()}</span>
        <TicketStatusBadge status={ticket.status} ticketId={ticket.id} readOnly />
      </div>
      <h3 className="text-sm font-semibold text-text-primary m-0 leading-snug overflow-hidden line-clamp-2" title={ticket.title}>{truncatedTitle}</h3>
      <div className="flex items-center gap-2 flex-wrap">
        <TicketPriorityBadge priority={ticket.priority} confirmed={ticket.priorityConfirmed !== false} size="sm" />
        {dept && <span className="text-xs text-text-tertiary py-0.5 px-2 bg-bg-subtle rounded-sm">{dept.name}</span>}
      </div>
      <div className="flex items-center justify-between gap-2 mt-auto">
        <div className="flex items-center min-w-0">
          {assignee ? (
            <div className="flex items-center gap-2 min-w-0">
              <Avatar
                initials={assignee.avatarInitials}
                color={assignee.avatarColor}
                size="xs"
                name={assignee.name}
              />
              <span className="text-xs text-text-secondary whitespace-nowrap overflow-hidden text-ellipsis">{assignee.name}</span>
            </div>
          ) : (
            <span className="text-xs text-text-disabled italic">Unassigned</span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {dept && (
            <SLACountdown
              createdAt={ticket.createdAt}
              slaDurationMs={dept.sla.resolutionTimeMs}
              variant="pill"
            />
          )}
          <span className="text-xs text-text-tertiary">{format(new Date(ticket.createdAt), 'MMM d')}</span>
        </div>
      </div>
    </article>
  );
}
