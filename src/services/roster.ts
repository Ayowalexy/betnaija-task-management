/** MOCK roster service — same validation and messages as the API's roster.service.ts. */
import { useRosterStore } from '@/store/rosterStore';
import { useUserStore } from '@/store/userStore';
import { useAuthStore } from '@/store/authStore';
import { recordAudit } from '@/store/auditStore';
import type { Shift } from '@/types/index';
import { mockDelay } from './common';

export interface CreateShiftPayload {
  userId: string;
  departmentId: string;
  date: string;
  startTime: string;
  endTime: string;
}

type ShiftRow = Omit<CreateShiftPayload, 'departmentId'>;

/** Thrown by importShifts when any row is rejected; nothing is saved. */
export class RosterImportError extends Error {
  readonly errors: { index: number; message: string }[];
  constructor(errors: { index: number; message: string }[]) {
    super(`${errors.length} row(s) could not be imported.`);
    this.errors = errors;
  }
}

/** Per-row errors (by index into the rows sent) from a failed import; empty for other errors. */
export function rowErrors(err: unknown): Map<number, string> {
  return new Map(err instanceof RosterImportError ? err.errors.map((e) => [e.index, e.message]) : []);
}

/** Dept heads may only manage their own department's roster. */
function assertScope(departmentId: string) {
  const me = useAuthStore.getState().currentUser;
  if (me?.role === 'dept_head' && me.departmentId !== departmentId) {
    throw new Error('You can only manage the roster for your own department.');
  }
}

/** One message per row (null = valid), checking earlier rows of the same batch for overlaps too. */
function validateShifts(departmentId: string, rows: ShiftRow[], excludeShiftId?: string): (string | null)[] {
  const users = useUserStore.getState().users;
  const accepted: ShiftRow[] = useRosterStore
    .getState()
    .shifts.filter((s) => s.id !== excludeShiftId)
    .map((s) => ({ userId: s.userId, date: s.date, startTime: s.startTime, endTime: s.endTime }));
  return rows.map((r) => {
    const u = users.find((x) => x.id === r.userId && x.status !== 'removed');
    if (!u) return 'User not found';
    if (u.departmentId !== departmentId) return 'Not a member of this department';
    if (u.status !== 'active') return 'User is disabled';
    if (r.endTime <= r.startTime) return 'End time must be after start time';
    const clash = accepted.find((a) => a.userId === r.userId && a.date === r.date && a.startTime < r.endTime && r.startTime < a.endTime);
    if (clash) return `Overlaps an existing shift (${clash.startTime}–${clash.endTime})`;
    accepted.push(r);
    return null;
  });
}

export const rosterApi = {
  create: async (payload: CreateShiftPayload): Promise<Shift> => {
    await mockDelay(null, 150);
    assertScope(payload.departmentId);
    const [error] = validateShifts(payload.departmentId, [payload]);
    if (error) throw new Error(error);
    const shift = useRosterStore.getState().addShift(payload);
    recordAudit({ action: 'create', entityType: 'shift', entityId: shift.id, body: { ...payload } });
    return shift;
  },
  update: async (id: string, payload: Partial<ShiftRow>): Promise<Shift> => {
    await mockDelay(null, 150);
    const shift = useRosterStore.getState().shifts.find((s) => s.id === id);
    if (!shift) throw new Error(`Shift ${id} not found`);
    assertScope(shift.departmentId);
    const next = { ...shift, ...payload };
    const [error] = validateShifts(shift.departmentId, [next], id);
    if (error) throw new Error(error);
    useRosterStore.getState().updateShift(id, payload);
    recordAudit({ action: 'update', entityType: 'shift', entityId: id, body: { ...payload } });
    return next;
  },
  remove: async (id: string): Promise<void> => {
    await mockDelay(null, 150);
    const shift = useRosterStore.getState().shifts.find((s) => s.id === id);
    if (!shift) throw new Error(`Shift ${id} not found`);
    assertScope(shift.departmentId);
    useRosterStore.getState().deleteShift(id);
    recordAudit({ action: 'delete', entityType: 'shift', entityId: id });
  },
  /** All-or-nothing bulk import: if any row is invalid nothing is saved (RosterImportError). */
  importShifts: async (departmentId: string, rows: ShiftRow[]): Promise<{ created: number }> => {
    await mockDelay(null, 300);
    assertScope(departmentId);
    const errors = validateShifts(departmentId, rows)
      .map((message, index) => (message ? { index, message } : null))
      .filter((e): e is { index: number; message: string } => e !== null);
    if (errors.length) throw new RosterImportError(errors);
    const created = useRosterStore.getState().addShifts(rows.map((r) => ({ ...r, departmentId })));
    recordAudit({ action: 'create', entityType: 'shift', entityId: departmentId, body: { imported: created.length } });
    return { created: created.length };
  },
};
