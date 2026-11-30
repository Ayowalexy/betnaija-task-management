import { cn } from '@/lib/cn';
import React from 'react';
import type { TicketStatus, TicketPriority } from '../../types/index.js';

const VARIANTS = {
  default: { badge: 'bg-bg-muted text-text-secondary', dot: 'bg-text-tertiary' },
  success: { badge: 'bg-success-bg text-success-text', dot: 'bg-success' },
  warning: { badge: 'bg-warning-bg text-warning-text', dot: 'bg-warning' },
  error: { badge: 'bg-error-bg text-error-text', dot: 'bg-error' },
  info: { badge: 'bg-info-bg text-info-text', dot: 'bg-info' },
  purple: { badge: 'bg-[#f5f3ff] text-[#3b0764] dark:bg-[#1a1030] dark:text-[#c4b5fd]', dot: 'bg-[#8b5cf6]' },
} as const;

const SIZES = {
  sm: 'h-5 px-2 py-0 text-xs',
  md: 'h-6 px-3 py-0 text-xs',
} as const;

interface BadgeProps {
  variant?: 'default' | 'success' | 'warning' | 'error' | 'info' | 'purple';
  size?: 'sm' | 'md';
  children: React.ReactNode;
  dot?: boolean;
}

export function Badge({
  variant = 'default',
  size = 'md',
  children,
  dot = false,
}: BadgeProps) {
  const cls = cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full font-sans font-medium leading-none', VARIANTS[variant].badge, SIZES[size]);

  return (
    <span className={cls}>
      {dot && <span className={cn('size-1.5 shrink-0 rounded-full', VARIANTS[variant].dot)} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function getStatusVariant(status: TicketStatus): BadgeProps['variant'] {
  switch (status) {
    case 'open':
      return 'info';
    case 'in_progress':
      return 'info';
    case 'pending':
      return 'warning';
    case 'transferred':
      return 'purple';
    case 'defaulted':
      return 'default';
    case 'escalated':
      return 'warning';
    case 'resolved':
      return 'success';
    case 'closed':
      return 'default';
    default:
      return 'default';
  }
}

export function getPriorityVariant(priority: TicketPriority): BadgeProps['variant'] {
  switch (priority) {
    case 'low':
      return 'success';
    case 'medium':
      return 'warning';
    case 'high':
      return 'warning';
    case 'critical':
      return 'error';
    default:
      return 'default';
  }
}
