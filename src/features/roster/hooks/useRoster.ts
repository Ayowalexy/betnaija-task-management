import { useState, useCallback, useMemo } from 'react';
import { startOfWeek, endOfWeek, addWeeks, parseISO, isWithinInterval } from 'date-fns';
import type { Shift } from '../../../types/index';
import { useRosterStore } from '../../../store/rosterStore';
import { getUserById } from '../../../mocks/users';
import type { ShiftBlock } from '../types';

interface UseRosterReturn {
  shifts: Shift[];
  weekStart: Date;
  weekEnd: Date;
  nextWeek: () => void;
  prevWeek: () => void;
  getWeekShifts: (date: Date) => Shift[];
  addShift: (shift: Omit<Shift, 'id'>) => void;
  deleteShift: (id: string) => void;
  currentWeekShifts: ShiftBlock[];
}

export function useRoster(departmentId: string): UseRosterReturn {
  const shifts = useRosterStore((s) => s.shifts);
  const storeAdd = useRosterStore((s) => s.addShift);
  const storeDelete = useRosterStore((s) => s.deleteShift);
  const [weekOffset, setWeekOffset] = useState(0);

  const baseDate = useMemo(() => {
    const base = new Date(2026, 5, 26); // June 26 2026
    return addWeeks(base, weekOffset);
  }, [weekOffset]);

  const weekStart = useMemo(
    () => startOfWeek(baseDate, { weekStartsOn: 1 }),
    [baseDate]
  );
  const weekEnd = useMemo(
    () => endOfWeek(baseDate, { weekStartsOn: 1 }),
    [baseDate]
  );

  // Fetch shifts for the visible week whenever navigation moves it
  useEffect(() => {
    setLoading(true);
    rosterApi.list({
      departmentId,
      dateFrom: format(weekStart, 'yyyy-MM-dd'),
      dateTo: format(weekEnd, 'yyyy-MM-dd'),
    }).then((res) => {
      setShifts(res.data);
    }).catch(() => {
      // silent – keep existing shifts
    }).finally(() => {
      setLoading(false);
    });
  }, [departmentId, weekStart, weekEnd, nonce]);

  const getWeekShifts = useCallback(
    (date: Date): Shift[] => {
      const ws = startOfWeek(date, { weekStartsOn: 1 });
      const we = endOfWeek(date, { weekStartsOn: 1 });
      return shifts.filter((s) => {
        const d = new Date(s.date);
        return s.departmentId === departmentId && d >= ws && d <= we;
      });
    },
    [shifts, departmentId]
  );

  const currentWeekShifts = useMemo<ShiftBlock[]>(() => {
    const weekShifts = getWeekShifts(baseDate);
    return weekShifts
      .map((shift) => {
        const user = getUserById(shift.userId);
        if (!user) return null;
        return { shift, user };
      })
      .filter((s): s is ShiftBlock => s !== null);
  }, [getWeekShifts, baseDate]);

  const addShift = useCallback((shiftData: Omit<Shift, 'id'>) => {
    storeAdd(shiftData);
  }, [storeAdd]);

  const deleteShift = useCallback((id: string) => {
    storeDelete(id);
  }, [storeDelete]);

  const nextWeek = useCallback(() => setWeekOffset((o) => o + 1), []);
  const prevWeek = useCallback(() => setWeekOffset((o) => o - 1), []);

  return { shifts, weekStart, weekEnd, nextWeek, prevWeek, getWeekShifts, addShift, deleteShift, currentWeekShifts };
}
