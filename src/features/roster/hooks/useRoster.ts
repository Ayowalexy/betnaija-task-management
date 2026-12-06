import { useMemo } from 'react';
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, format } from 'date-fns';
import type { Shift } from '@/types/index';
import { useRosterStore } from '@/store/rosterStore';
import { useUserStore } from '@/store/userStore';
import type { ShiftBlock } from '../types';

export type RosterView = 'week' | 'month';

/** Roster dates are local calendar days — always format locally, never via toISOString(). */
export const toYmd = (d: Date): string => format(d, 'yyyy-MM-dd');

interface UseRosterOptions {
  /** Department to show (dept heads, root admins). */
  departmentId?: string;
  /** One person's shifts across departments instead (team members' My Shifts). */
  userId?: string;
  view: RosterView;
  /** Any day inside the week / month being shown. */
  anchor: Date;
  /** False while there's nothing to show yet (e.g. no department picked). */
  enabled?: boolean;
}

interface UseRosterReturn {
  /** First and last day of the visible grid (whole weeks, Monday–Sunday). */
  rangeStart: Date;
  rangeEnd: Date;
  blocks: ShiftBlock[];
}

const byDateTime = (a: Shift, b: Shift) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime);

/** The visible roster range (a week, or the whole weeks covering a month) and its shifts, from the mock store. */
export function useRoster({ departmentId, userId, view, anchor, enabled = true }: UseRosterOptions): UseRosterReturn {
  const shifts = useRosterStore((s) => s.shifts);
  const users = useUserStore((s) => s.users);

  const rangeStart = useMemo(
    () => startOfWeek(view === 'month' ? startOfMonth(anchor) : anchor, { weekStartsOn: 1 }),
    [anchor, view],
  );
  const rangeEnd = useMemo(
    () => endOfWeek(view === 'month' ? endOfMonth(anchor) : anchor, { weekStartsOn: 1 }),
    [anchor, view],
  );

  const blocks = useMemo<ShiftBlock[]>(() => {
    if (!enabled) return [];
    const from = toYmd(rangeStart);
    const to = toYmd(rangeEnd);
    return shifts
      .filter((s) => s.date >= from && s.date <= to)
      .filter((s) => (userId ? s.userId === userId : s.departmentId === departmentId))
      .sort(byDateTime)
      .map((shift) => ({ shift, user: users.find((u) => u.id === shift.userId) }))
      .filter((b): b is ShiftBlock => !!b.user);
  }, [enabled, shifts, users, rangeStart, rangeEnd, userId, departmentId]);

  return { rangeStart, rangeEnd, blocks };
}
