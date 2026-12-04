import { clsx } from 'clsx';
import type { ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Joins conditional class names and resolves Tailwind conflicts so the *last* class wins
 * (e.g. `cn('px-4 bg-bg-subtle', active && 'bg-primary')` → bg-primary).
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
