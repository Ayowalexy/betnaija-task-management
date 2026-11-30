import { cn } from '@/lib/cn';
import React from 'react';

const POSITIONS: Record<string, string> = {
  top: 'bottom-[calc(100%_+_var(--space-2))] left-1/2 -translate-x-1/2 after:top-full after:left-1/2 after:-translate-x-1/2 after:border-t-bg-inverse',
  bottom: 'top-[calc(100%_+_var(--space-2))] left-1/2 -translate-x-1/2 after:bottom-full after:left-1/2 after:-translate-x-1/2 after:border-b-bg-inverse',
  left: 'right-[calc(100%_+_var(--space-2))] top-1/2 -translate-y-1/2 after:left-full after:top-1/2 after:-translate-y-1/2 after:border-l-bg-inverse',
  right: 'left-[calc(100%_+_var(--space-2))] top-1/2 -translate-y-1/2 after:right-full after:top-1/2 after:-translate-y-1/2 after:border-r-bg-inverse',
};

interface TooltipProps {
  content: string;
  children: React.ReactElement;
  position?: 'top' | 'bottom' | 'left' | 'right';
}

export function Tooltip({ content, children, position = 'top' }: TooltipProps) {
  return (
    <span className="group/tooltip relative inline-flex items-center">
      {children}
      <span
        className={cn('absolute z-(--z-tooltip) bg-bg-inverse text-text-inverse font-sans text-xs font-medium leading-snug py-1 px-2 rounded-sm whitespace-nowrap pointer-events-none opacity-0 transition-opacity duration-100 ease-ui shadow-(--shadow-md) group-hover/tooltip:opacity-100 after:absolute after:border-5 after:border-transparent', POSITIONS[position])}
        role="tooltip"
        aria-hidden="true"
      >
        {content}
      </span>
    </span>
  );
}
