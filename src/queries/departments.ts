import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { departmentsApi } from '@/api/departments';
import type { CreateDepartmentPayload, CreateRequestTypePayload } from '@/api/departments';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

type ListParams = Parameters<typeof departmentsApi.list>[0];

/** Departments change rarely; cached for 5 minutes. */
export function useDepartments(params: ListParams = { limit: 100 }, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.departments.list(params),
    queryFn: () => departmentsApi.list(params),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
    enabled: options?.enabled ?? true,
  });
}

export function useDepartment(id: string | undefined) {
  return useQuery({ queryKey: qk.departments.detail(id ?? ''), queryFn: () => departmentsApi.get(id!), enabled: !!id });
}

export function useCreateDepartment() {
  return useApiMutation((payload: CreateDepartmentPayload) => departmentsApi.create(payload), { invalidates: AFFECTS.departments });
}

export function useUpdateDepartment() {
  return useApiMutation(
    ({ id, payload }: { id: string; payload: Parameters<typeof departmentsApi.update>[1] }) => departmentsApi.update(id, payload),
    { invalidates: AFFECTS.departments },
  );
}

export function useRemoveDepartment() {
  return useApiMutation((id: string) => departmentsApi.remove(id), { invalidates: AFFECTS.departments });
}

export function useAddDepartmentMember() {
  return useApiMutation(
    ({ departmentId, userId }: { departmentId: string; userId: string }) => departmentsApi.addMember(departmentId, userId),
    { invalidates: AFFECTS.departments },
  );
}

export function useRemoveDepartmentMember() {
  return useApiMutation(
    ({ departmentId, userId }: { departmentId: string; userId: string }) => departmentsApi.removeMember(departmentId, userId),
    { invalidates: AFFECTS.departments },
  );
}

export function useCreateRequestType() {
  return useApiMutation(
    ({ departmentId, payload }: { departmentId: string; payload: CreateRequestTypePayload }) =>
      departmentsApi.createRequestType(departmentId, payload),
    { invalidates: [qk.departments.all] },
  );
}

export function useUpdateRequestType() {
  return useApiMutation(
    ({ departmentId, requestTypeId, payload }: { departmentId: string; requestTypeId: string; payload: Partial<CreateRequestTypePayload> }) =>
      departmentsApi.updateRequestType(departmentId, requestTypeId, payload),
    { invalidates: [qk.departments.all] },
  );
}

export function useRemoveRequestType() {
  return useApiMutation(
    ({ departmentId, requestTypeId }: { departmentId: string; requestTypeId: string }) =>
      departmentsApi.removeRequestType(departmentId, requestTypeId),
    { invalidates: [qk.departments.all] },
  );
}

/**
 * Saves the SLA of several departments at once (settings → SLA defaults). Each update succeeds or
 * fails on its own; the result lists them in order. The cache is refreshed once, at the end.
 */
export function useUpdateDepartmentSlas() {
  return useApiMutation(
    (rows: { id: string; sla: { responseTimeMs: number; resolutionTimeMs: number } }[]) =>
      Promise.allSettled(rows.map((r) => departmentsApi.update(r.id, { sla: r.sla }))),
    { invalidates: AFFECTS.departments },
  );
}
