import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { rosterApi } from '@/api/roster';
import type { CreateShiftPayload, ImportShiftRow } from '@/api/roster';
import type { Shift } from '@/types/index';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

type ListParams = Omit<NonNullable<Parameters<typeof rosterApi.list>[0]>, 'page' | 'limit'>;

/** Every shift in the range (the roster grid needs all of them, so all pages are fetched). */
export function useShifts(params: ListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.roster.list(params),
    queryFn: async (): Promise<Shift[]> => {
      const limit = 200;
      const first = await rosterApi.list({ ...params, page: 1, limit });
      const pages = Math.ceil(first.total / limit);
      const rest = await Promise.all(
        Array.from({ length: Math.max(0, pages - 1) }, (_, i) => rosterApi.list({ ...params, page: i + 2, limit })),
      );
      return [first, ...rest].flatMap((r) => r.data);
    },
    placeholderData: keepPreviousData,
    enabled: options?.enabled ?? true,
  });
}

export function useCreateShift() {
  return useApiMutation((payload: CreateShiftPayload) => rosterApi.create(payload), { invalidates: AFFECTS.roster });
}

export function useUpdateShift() {
  return useApiMutation(({ id, payload }: { id: string; payload: Partial<CreateShiftPayload> }) => rosterApi.update(id, payload), {
    invalidates: AFFECTS.roster,
  });
}

export function useDeleteShift() {
  return useApiMutation((id: string) => rosterApi.remove(id), { invalidates: AFFECTS.roster });
}

/** All-or-nothing; on failure use rowErrors(err) from '@/api/roster' for per-row messages. */
export function useImportShifts() {
  return useApiMutation(
    ({ departmentId, rows }: { departmentId: string; rows: ImportShiftRow[] }) => rosterApi.importShifts(departmentId, rows),
    { invalidates: AFFECTS.roster },
  );
}
