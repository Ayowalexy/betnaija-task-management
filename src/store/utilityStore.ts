import { create } from 'zustand';
import type { Utility, UtilityOption } from '../types/index.js';
import { UTILITIES } from '../mocks/utilities.js';
import { UTILITY_REQUESTS } from '../mocks/utilityRequests.js';
import { UTILITY_REQUEST_HISTORY } from '../mocks/utilityRequestHistory.js';

/**
 * An approved booking that hasn't ended yet holds its option until the booking's end time
 * (as the API does when a request is approved). Applied once to the seed data.
 */
function withActiveBookings(utilities: Utility[]): Utility[] {
  const now = Date.now();
  const holds = new Map<string, { until: string; requestId: string }>();
  for (const r of [...UTILITY_REQUESTS, ...UTILITY_REQUEST_HISTORY]) {
    if (r.status !== 'approved') continue;
    const end = new Date(`${r.date}T${r.endTime}`);
    if (end.getTime() <= now) continue;
    const prev = holds.get(r.utilityOptionId);
    if (!prev || prev.until < end.toISOString()) holds.set(r.utilityOptionId, { until: end.toISOString(), requestId: r.id });
  }
  return utilities.map((u) => ({
    ...u,
    options: u.options.map((o) => {
      const hold = holds.get(o.id);
      return hold && o.isAvailable
        ? { ...o, isAvailable: false, unavailableUntil: hold.until, unavailableReason: `Booked via request ${hold.requestId}` }
        : o;
    }),
  }));
}

interface UtilityStore {
  utilities: Utility[];
  addUtility: (utility: Utility) => void;
  updateUtility: (id: string, updates: Partial<Utility>) => void;
  deleteUtility: (id: string) => void;
  addOption: (utilityId: string, option: UtilityOption) => void;
  removeOption: (utilityId: string, optionId: string) => void;
  /** Switch an option off (optionally until a time, with a reason) or back on. */
  setOptionAvailability: (
    utilityId: string,
    optionId: string,
    availability: Pick<UtilityOption, 'isAvailable' | 'unavailableUntil' | 'unavailableReason'>,
  ) => void;
}

export const useUtilityStore = create<UtilityStore>((set) => ({
  utilities: withActiveBookings(UTILITIES),

  addUtility: (utility: Utility) => {
    set((state) => ({ utilities: [utility, ...state.utilities] }));
  },

  updateUtility: (id: string, updates: Partial<Utility>) => {
    set((state) => ({
      utilities: state.utilities.map((u) =>
        u.id === id ? { ...u, ...updates, updatedAt: new Date().toISOString() } : u
      ),
    }));
  },

  deleteUtility: (id: string) => {
    set((state) => ({ utilities: state.utilities.filter((u) => u.id !== id) }));
  },

  addOption: (utilityId: string, option: UtilityOption) => {
    set((state) => ({
      utilities: state.utilities.map((u) =>
        u.id === utilityId
          ? { ...u, options: [...u.options, option], updatedAt: new Date().toISOString() }
          : u
      ),
    }));
  },

  removeOption: (utilityId: string, optionId: string) => {
    set((state) => ({
      utilities: state.utilities.map((u) =>
        u.id === utilityId
          ? {
              ...u,
              options: u.options.filter((o) => o.id !== optionId),
              updatedAt: new Date().toISOString(),
            }
          : u
      ),
    }));
  },

  setOptionAvailability: (utilityId, optionId, availability) => {
    set((state) => ({
      utilities: state.utilities.map((u) =>
        u.id === utilityId
          ? {
              ...u,
              options: u.options.map((o) => (o.id === optionId ? { ...o, ...availability } : o)),
              updatedAt: new Date().toISOString(),
            }
          : u
      ),
    }));
  },
}));
