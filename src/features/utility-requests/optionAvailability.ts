import { format } from 'date-fns';
import type { UtilityOption } from '@/types/index.js';

/**
 * An option is bookable unless it's switched off (or booked) and not yet due back. Once
 * `unavailableUntil` has passed it counts as available again, matching the backend check.
 */
export function isOptionAvailable(o: UtilityOption, now: Date = new Date()): boolean {
  if (o.isAvailable) return true;
  return !!o.unavailableUntil && new Date(o.unavailableUntil).getTime() <= now.getTime();
}

/** "Projector A — unavailable until Dec 5, 4:00 PM — Booked via request …" */
export function optionLabel(o: UtilityOption): string {
  if (isOptionAvailable(o)) return o.name;
  const until = o.unavailableUntil ? ` until ${format(new Date(o.unavailableUntil), 'MMM d, h:mm a')}` : '';
  const reason = o.unavailableReason ? ` — ${o.unavailableReason}` : '';
  return `${o.name} — unavailable${until}${reason}`;
}

/** Select option for a utility option: unavailable ones are shown but can't be picked. */
export function optionChoice(o: UtilityOption): { value: string; label: string; disabled: boolean } {
  return { value: o.id, label: optionLabel(o), disabled: !isOptionAvailable(o) };
}
