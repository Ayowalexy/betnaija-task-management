/** MOCK roster service. */
import { useRosterStore } from '@/store/rosterStore';
import { recordAudit } from '@/store/auditStore';
import type { Shift } from '@/types/index';
import { mockDelay } from './common';

export const rosterApi = {
  create: async (payload: Omit<Shift, 'id'>): Promise<Shift> => {
    const clash = useRosterStore.getState().shifts.some(
      (s) => s.userId === payload.userId && s.date === payload.date && s.startTime < payload.endTime && payload.startTime < s.endTime,
    );
    if (clash) throw new Error('Overlaps an existing shift for this person');
    const shift = useRosterStore.getState().addShift(payload);
    recordAudit({ action: 'create', entityType: 'shift', entityId: shift.id, body: { ...payload } });
    return mockDelay(shift, 40);
  },
  remove: async (id: string): Promise<void> => {
    useRosterStore.getState().deleteShift(id);
    recordAudit({ action: 'delete', entityType: 'shift', entityId: id });
    return mockDelay(undefined, 40);
  },
};
