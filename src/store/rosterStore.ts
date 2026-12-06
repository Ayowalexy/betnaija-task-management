import { create } from 'zustand';
import type { Shift } from '../types/index';
import { ROSTER } from '../mocks/roster';
import { ROSTER_AROUND_TODAY } from '../mocks/rosterHistory';

/** Mock roster shifts, shared by the roster page and the Excel import. */
interface RosterStore {
  shifts: Shift[];
  addShift: (shift: Omit<Shift, 'id'>) => Shift;
  /** Adds several shifts at once (the all-or-nothing Excel import). */
  addShifts: (shifts: Omit<Shift, 'id'>[]) => Shift[];
  updateShift: (id: string, patch: Partial<Omit<Shift, 'id'>>) => void;
  deleteShift: (id: string) => void;
}

let seq = 0;
const newId = () => `sh-${Date.now().toString(36)}-${++seq}`;

export const useRosterStore = create<RosterStore>((set) => ({
  shifts: [...ROSTER, ...ROSTER_AROUND_TODAY],
  addShift: (data) => {
    const shift: Shift = { ...data, id: newId() };
    set((s) => ({ shifts: [...s.shifts, shift] }));
    return shift;
  },
  addShifts: (rows) => {
    const created = rows.map((data) => ({ ...data, id: newId() }));
    set((s) => ({ shifts: [...s.shifts, ...created] }));
    return created;
  },
  updateShift: (id, patch) => set((s) => ({ shifts: s.shifts.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
  deleteShift: (id) => set((s) => ({ shifts: s.shifts.filter((x) => x.id !== id) })),
}));
