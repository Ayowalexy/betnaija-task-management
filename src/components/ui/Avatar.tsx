import { cn } from '@/lib/cn';

const SIZES = {
  xs: 'size-6 text-[9px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-12 text-base',
} as const;

/** Online dot scales with the avatar. */
const DOT_SIZES = {
  xs: 'size-[7px] border-[1.5px]',
  sm: 'size-2 border-2',
  md: 'size-2.5 border-2',
  lg: 'size-3 border-2',
} as const;

interface AvatarProps {
  initials: string;
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  online?: boolean;
  name?: string;
}

export function Avatar({
  initials,
  color,
  size = 'md',
  online = false,
  name,
}: AvatarProps) {
  const cls = cn('relative inline-flex shrink-0 select-none items-center justify-center rounded-full font-sans font-semibold uppercase tracking-wide text-white', SIZES[size]);

  return (
    <div
      className={cls}
      style={{ backgroundColor: color }}
      title={name}
      aria-label={name ?? initials}
      role="img"
    >
      {initials.slice(0, 2).toUpperCase()}
      {online && <span className={cn('absolute bottom-0 right-0 rounded-full border-bg-elevated bg-success', DOT_SIZES[size])} aria-label="Online" />}
    </div>
  );
}
