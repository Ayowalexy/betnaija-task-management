import { useMemo, useState } from 'react';
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, format, parseISO, differenceInCalendarDays } from 'date-fns';
import type { Shift, User } from '@/types/index';
import { useShifts } from '@/queries/roster';
import type { ShiftBlock } from '../types';

export type RosterView = 'week' | 'month';

/** Roster dates are local calendar days — always format locally, never via toISOString(). */
export const toYmd = (d: Date): string => format(d, 'yyyy-MM-dd');

interface UseRosterOptions {
  /** Department to show. Omit for a team member — the API already limits them to their own shifts. */
  departmentId?: string;
  view: RosterView;
  /** Any day inside the week / month being shown. */
  anchor: Date;
  /** False while there's nothing to load yet (e.g. an admin who hasn't picked a department). */
  enabled?: boolean;
}

interface UseRosterReturn {
  /** First and last day of the visible grid (whole weeks, Monday–Sunday). */
  rangeStart: Date;
  rangeEnd: Date;
  /**
   * The days the grid should draw: the requested range once its data is in, otherwise the range
   * whose shifts are still on screen (so paging keeps the previous grid, dimmed, instead of
   * flashing an empty one).
   */
  gridStart: Date;
  gridEnd: Date;
  blocks: ShiftBlock[];
  /** First load of this range with nothing to show yet. */
  isPending: boolean;
  /** Any fetch in flight (the previous range stays on screen while the next loads). */
  isFetching: boolean;
  error: string | null;
  refetch: () => void;
}

/** GET /roster enriches each shift with userName/userInitials/userColor — enough for a display-only user. */
function displayUser(shift: Shift): User {
  const name = shift.userName ?? 'Unknown user';
  return {
    id: shift.userId,
    name,
    email: '',
    role: 'team_member',
    departmentId: shift.departmentId,
    status: 'active',
    avatarInitials: shift.userInitials ?? name.slice(0, 2).toUpperCase(),
    avatarColor: shift.userColor ?? '#4F6EF7',
    joinDate: '',
    lastLogin: null,
    isOnline: false,
    isFirstLogin: false,
    notificationPrefs: { email: true, teams: false, whatsapp: false },
  };
}

const byDateTime = (a: Shift, b: Shift) =>
  a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || (a.userName ?? '').localeCompare(b.userName ?? '');

/** The visible roster range and its shifts, read through the shared query cache. */
export function useRoster({ departmentId, view, anchor, enabled = true }: UseRosterOptions): UseRosterReturn {
  const rangeStart = useMemo(
    () => startOfWeek(view === 'month' ? startOfMonth(anchor) : anchor, { weekStartsOn: 1 }),
    [anchor, view],
  );
  const rangeEnd = useMemo(
    () => endOfWeek(view === 'month' ? endOfMonth(anchor) : anchor, { weekStartsOn: 1 }),
    [anchor, view],
  );
  const dateFrom = toYmd(rangeStart);
  const dateTo = toYmd(rangeEnd);

  const query = useShifts({ departmentId, dateFrom, dateTo }, { enabled });

  // The range the data on screen belongs to. Updated (during render) whenever real data for the
  // requested range arrives; while the next range loads, keepPreviousData serves the old one.
  const [shown, setShown] = useState({ from: dateFrom, to: dateTo });
  const settled = !query.isPlaceholderData && query.data !== undefined;
  if (settled && (shown.from !== dateFrom || shown.to !== dateTo)) setShown({ from: dateFrom, to: dateTo });
  // Only keep the old grid when it has the same shape (a week for a week, a month for a month).
  const isWeekSpan = (from: string, to: string) => differenceInCalendarDays(parseISO(to), parseISO(from)) === 6;
  const showingPrevious = enabled && query.isPlaceholderData && isWeekSpan(shown.from, shown.to) === isWeekSpan(dateFrom, dateTo);
  const gridStart = useMemo(() => (showingPrevious ? parseISO(shown.from) : rangeStart), [showingPrevious, shown.from, rangeStart]);
  const gridEnd = useMemo(() => (showingPrevious ? parseISO(shown.to) : rangeEnd), [showingPrevious, shown.to, rangeEnd]);

  const blocks = useMemo<ShiftBlock[]>(
    () => (enabled ? [...(query.data ?? [])].sort(byDateTime).map((shift) => ({ shift, user: displayUser(shift) })) : []),
    [query.data, enabled],
  );

  return {
    rangeStart,
    rangeEnd,
    gridStart,
    gridEnd,
    blocks,
    isPending: enabled && query.isPending,
    isFetching: enabled && query.isFetching,
    error: query.isError ? query.error.message : null,
    refetch: () => void query.refetch(),
  };
}
