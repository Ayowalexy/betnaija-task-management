import { cn } from '@/lib/cn';
import type { CSSProperties, ReactElement } from 'react';

interface SkeletonLoaderProps {
  width?: string;
  height?: string;
  borderRadius?: string;
  count?: number;
  className?: string;
}

export function SkeletonLoader({
  width = '100%',
  height = '16px',
  borderRadius,
  count = 1,
  className,
}: SkeletonLoaderProps): ReactElement {
  const style: CSSProperties = {
    width,
    height,
    ...(borderRadius ? { borderRadius } : {}),
  };

  if (count === 1) {
    return (
      <span
        className={cn('block bg-[linear-gradient(90deg,_var(--color-bg-muted)_0%,_var(--color-bg-subtle)_50%,_var(--color-bg-muted)_100%)] bg-[length:200%_100%] animate-shimmer rounded-md shrink-0', className ? ` ${className}` : '')}
        style={style}
        aria-hidden="true"
      />
    );
  }

  return (
    <span className="flex flex-col gap-2" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={cn('block bg-[linear-gradient(90deg,_var(--color-bg-muted)_0%,_var(--color-bg-subtle)_50%,_var(--color-bg-muted)_100%)] bg-[length:200%_100%] animate-shimmer rounded-md shrink-0', className ? ` ${className}` : '')}
          style={style}
        />
      ))}
    </span>
  );
}
