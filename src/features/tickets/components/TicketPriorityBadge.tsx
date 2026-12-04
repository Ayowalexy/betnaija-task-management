import { cn } from '@/lib/cn';
import type { TicketPriority } from '../../../types/index';

const PRIORITY_CLASSES: Record<TicketPriority, string> = {
  low: 'bg-priority-low-bg text-priority-low-text',
  medium: 'bg-priority-medium-bg text-priority-medium-text',
  high: 'bg-priority-high-bg text-priority-high-text',
  critical: 'bg-priority-critical-bg text-priority-critical-text',
};

const SIZES = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2 py-[3px] text-xs',
} as const;

const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

interface TicketPriorityBadgeProps {
  priority: TicketPriority;
  size?: 'sm' | 'md';
}

export function TicketPriorityBadge({ priority, size = 'md' }: TicketPriorityBadgeProps) {
  return (
    <span className={cn('inline-flex items-center rounded-full font-medium tracking-wide whitespace-nowrap', PRIORITY_CLASSES[priority], SIZES[size])}>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}
