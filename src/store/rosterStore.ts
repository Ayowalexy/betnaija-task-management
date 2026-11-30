import { create } from 'zustand';
import type { Shift } from '../types/index';
import { ROSTER } from '../mocks/roster';

/** Mock roster shifts, shared by the roster page and the Excel import. */
interface RosterStore {
  shifts: Shift[];
  addShift: (shift: Omit<Shift, 'id'>) => Shift;
  deleteShift: (id: string) => void;
}

let seq = 0;

export const useRosterStore = create<RosterStore>((set) => ({
  shifts: [...ROSTER],
  addShift: (data) => {
    const shift: Shift = { ...data, id: `sh-${Date.now().toString(36)}-${++seq}` };
    set((s) => ({ shifts: [...s.shifts, shift] }));
    return shift;
  },
  deleteShift: (id) => set((s) => ({ shifts: s.shifts.filter((x) => x.id !== id) })),
}));
