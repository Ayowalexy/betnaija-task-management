import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { utilityRequestsApi } from '@/api/utility-requests';
import type { CreateUtilityRequestPayload, UpdateUtilityRequestPayload } from '@/api/utility-requests';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

type ListParams = Parameters<typeof utilityRequestsApi.list>[0];
type CountParams = Parameters<typeof utilityRequestsApi.statusCounts>[0];

export function useUtilityRequests(params: ListParams) {
  return useQuery({
    queryKey: qk.utilityRequests.list(params),
    queryFn: () => utilityRequestsApi.list(params),
    placeholderData: keepPreviousData,
  });
}

/** Exact per-status totals for the same scope and filters as the list. */
export function useUtilityRequestStatusCounts(params: CountParams) {
  return useQuery({
    queryKey: qk.utilityRequests.statusCounts(params),
    queryFn: () => utilityRequestsApi.statusCounts(params),
    placeholderData: keepPreviousData,
  });
}

export function useUtilityRequest(id: string | undefined) {
  return useQuery({ queryKey: qk.utilityRequests.detail(id ?? ''), queryFn: () => utilityRequestsApi.get(id!), enabled: !!id });
}

export function useCreateUtilityRequest() {
  return useApiMutation((payload: CreateUtilityRequestPayload) => utilityRequestsApi.create(payload), {
    invalidates: AFFECTS.utilityRequests,
  });
}

export function useUpdateUtilityRequest() {
  return useApiMutation(
    ({ id, payload }: { id: string; payload: UpdateUtilityRequestPayload }) => utilityRequestsApi.update(id, payload),
    { invalidates: AFFECTS.utilityRequests },
  );
}

export function useApproveUtilityRequest() {
  return useApiMutation((id: string) => utilityRequestsApi.approve(id), { invalidates: AFFECTS.utilityRequests });
}

export function useRejectUtilityRequest() {
  return useApiMutation(({ id, reason }: { id: string; reason: string }) => utilityRequestsApi.reject(id, reason), {
    invalidates: AFFECTS.utilityRequests,
  });
}

export function useCompleteUtilityRequest() {
  return useApiMutation((id: string) => utilityRequestsApi.complete(id), { invalidates: AFFECTS.utilityRequests });
}

export function useCancelUtilityRequest() {
  return useApiMutation((id: string) => utilityRequestsApi.cancel(id), { invalidates: AFFECTS.utilityRequests });
}
