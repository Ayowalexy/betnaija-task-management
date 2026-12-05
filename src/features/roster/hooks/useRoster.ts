import { useState, useCallback, useMemo, useEffect } from 'react';
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth, format } from 'date-fns';
import type { Shift, User } from '@/types/index';
import { rosterApi } from '@/api/roster';
import type { CreateShiftPayload } from '@/api/roster';
import type { ShiftBlock } from '../types';

export type RosterView = 'week' | 'month';

/** Roster dates are local calendar days — always format locally, never via toISOString(). */
export const toYmd = (d: Date): string => format(d, 'yyyy-MM-dd');

const PAGE_LIMIT = 500;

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
  blocks: ShiftBlock[];
  loading: boolean;
  error: string | null;
  reload: () => void;
  addShift: (payload: CreateShiftPayload) => Promise<void>;
  updateShift: (id: string, payload: Partial<CreateShiftPayload>) => Promise<void>;
  deleteShift: (id: string) => Promise<void>;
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

export function useRoster({ departmentId, view, anchor, enabled = true }: UseRosterOptions): UseRosterReturn {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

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

  useEffect(() => {
    if (!enabled) {
      setShifts([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    // Fetch every page of the visible range so nothing is silently cut off.
    (async () => {
      const all: Shift[] = [];
      for (let page = 1; ; page++) {
        const res = await rosterApi.list({ departmentId, dateFrom, dateTo, page, limit: PAGE_LIMIT });
        all.push(...res.data);
        if (res.data.length === 0 || all.length >= res.total) break;
      }
      return all;
    })()
      .then((all) => {
        if (!cancelled) setShifts(all.sort(byDateTime));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setShifts([]);
          setError(err instanceof Error ? err.message : 'Failed to load the roster.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [departmentId, dateFrom, dateTo, enabled, nonce]);

  const blocks = useMemo<ShiftBlock[]>(() => shifts.map((shift) => ({ shift, user: displayUser(shift) })), [shifts]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  // Create/update responses lack the user enrichment, so refetch rather than splice them in.
  const addShift = useCallback(async (payload: CreateShiftPayload) => {
    await rosterApi.create(payload);
    reload();
  }, [reload]);

  const updateShift = useCallback(async (id: string, payload: Partial<CreateShiftPayload>) => {
    await rosterApi.update(id, payload);
    reload();
  }, [reload]);

  const deleteShift = useCallback(async (id: string) => {
    await rosterApi.remove(id);
    setShifts((prev) => prev.filter((s) => s.id !== id));
  }, []);

  return { rangeStart, rangeEnd, blocks, loading, error, reload, addShift, updateShift, deleteShift };
}
