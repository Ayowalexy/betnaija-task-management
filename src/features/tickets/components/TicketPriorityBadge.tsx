import { cn } from '@/lib/cn';
import type { TicketPriority } from '../../../types/index';

export const PRIORITY_CLASSES: Record<TicketPriority, string> = {
  low: 'bg-priority-low-bg text-priority-low-text',
  medium: 'bg-priority-medium-bg text-priority-medium-text',
  high: 'bg-priority-high-bg text-priority-high-text',
  critical: 'bg-priority-critical-bg text-priority-critical-text',
};

const SIZES = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2 py-[3px] text-xs',
} as const;

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

/** Lowest to highest. */
export const PRIORITY_ORDER: TicketPriority[] = ['low', 'medium', 'high', 'critical'];

interface TicketPriorityBadgeProps {
  priority: TicketPriority;
  /** False while a custom request waits for the department head to set a priority. */
  confirmed?: boolean;
  size?: 'sm' | 'md';
}

export function TicketPriorityBadge({ priority, confirmed = true, size = 'md' }: TicketPriorityBadgeProps) {
  if (!confirmed) {
    return (
      <span
        className={cn('inline-flex items-center rounded-full font-medium tracking-wide whitespace-nowrap border border-dashed border-border-strong text-text-secondary bg-transparent', SIZES[size])}
        title="The department head will set the priority"
      >
        Awaiting priority
      </span>
    );
  }
  return (
    <span className={cn('inline-flex items-center rounded-full font-medium tracking-wide whitespace-nowrap', PRIORITY_CLASSES[priority], SIZES[size])}>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}
