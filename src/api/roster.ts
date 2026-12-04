import { apiGet, apiPost, apiPatch, apiDelete } from '../lib/apiClient';
import type { Shift } from '../types/index';
import type { PaginatedResponse } from './tickets';

export interface CreateShiftPayload {
  userId: string;
  departmentId: string;
  date: string;
  startTime: string;
  endTime: string;
}

/** One row of a bulk import — the department is given once for the whole batch. */
export type ImportShiftRow = Omit<CreateShiftPayload, 'departmentId'>;

/** Postgres `time`/`date` columns arrive as "HH:MM:SS" / ISO timestamps — normalise for the UI. */
const toShift = (s: Shift): Shift => ({
  ...s,
  date: String(s.date).slice(0, 10),
  startTime: String(s.startTime).slice(0, 5),
  endTime: String(s.endTime).slice(0, 5),
});

export const rosterApi = {
  list: async (params?: { departmentId?: string; dateFrom?: string; dateTo?: string; userId?: string; page?: number; limit?: number }): Promise<PaginatedResponse<Shift>> => {
    const res = await apiGet<PaginatedResponse<Shift>>('/roster', { params });
    return { ...res, data: res.data.map(toShift) };
  },

  create: async (payload: CreateShiftPayload): Promise<Shift> => toShift(await apiPost<Shift>('/roster', payload)),

  update: async (id: string, payload: Partial<CreateShiftPayload>): Promise<Shift> =>
    toShift(await apiPatch<Shift>(`/roster/${id}`, payload)),

  remove: async (id: string): Promise<void> => {
    await apiDelete(`/roster/${id}`);
  },

  /** All-or-nothing; on failure the error carries `errors: { index, message }[]` (see rowErrors). */
  importShifts: async (departmentId: string, shifts: ImportShiftRow[]): Promise<{ created: number }> =>
    apiPost<{ created: number }>('/roster/import', { departmentId, shifts }),
};

/** Per-row errors from a rejected bulk import, keyed by row index. */
export function rowErrors(err: unknown): Map<number, string> {
  const errors = (err as { response?: { data?: { errors?: { index: number; message: string }[] } } })?.response?.data?.errors;
  return new Map((errors ?? []).map((e) => [e.index, e.message]));
}
