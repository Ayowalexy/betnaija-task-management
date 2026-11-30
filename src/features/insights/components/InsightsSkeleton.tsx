import { cn } from '@/lib/cn';
import type { ReactElement } from 'react';

export function InsightsSkeleton(): ReactElement {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading insights">
      <div className="grid grid-cols-[repeat(auto-fill,_minmax(190px,_1fr))] gap-3">
        {Array.from({ length: 6 }, (_, i) => <div key={i} className={cn('rounded-lg bg-[linear-gradient(90deg,_var(--color-bg-muted)_25%,_var(--color-bg-subtle)_50%,_var(--color-bg-muted)_75%)] bg-[length:200%_100%] animate-shimmer motion-reduce:animate-none', 'h-26')} />)}
      </div>
      <div className={cn('rounded-lg bg-[linear-gradient(90deg,_var(--color-bg-muted)_25%,_var(--color-bg-subtle)_50%,_var(--color-bg-muted)_75%)] bg-[length:200%_100%] animate-shimmer motion-reduce:animate-none', 'h-80')} />
      <div className="grid grid-cols-[1fr_1fr] gap-4 [@media(max-width:900px)]:grid-cols-[1fr]">
        <div className={cn('rounded-lg bg-[linear-gradient(90deg,_var(--color-bg-muted)_25%,_var(--color-bg-subtle)_50%,_var(--color-bg-muted)_75%)] bg-[length:200%_100%] animate-shimmer motion-reduce:animate-none', 'h-65')} />
        <div className={cn('rounded-lg bg-[linear-gradient(90deg,_var(--color-bg-muted)_25%,_var(--color-bg-subtle)_50%,_var(--color-bg-muted)_75%)] bg-[length:200%_100%] animate-shimmer motion-reduce:animate-none', 'h-65')} />
      </div>
    </div>
  );
}
