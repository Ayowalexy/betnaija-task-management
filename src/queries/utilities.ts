import { useQuery } from '@tanstack/react-query';
import { utilitiesApi } from '@/api/utilities';
import type { CreateUtilityPayload, UpdateOptionAvailabilityPayload, UpdateUtilityPayload } from '@/api/utilities';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

type ListParams = Parameters<typeof utilitiesApi.list>[0];

export function useUtilities(params?: ListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.utilities.list(params),
    queryFn: () => utilitiesApi.list(params),
    enabled: options?.enabled ?? true,
  });
}

export function useUtility(id: string | undefined) {
  return useQuery({ queryKey: qk.utilities.detail(id ?? ''), queryFn: () => utilitiesApi.get(id!), enabled: !!id });
}

export function useCreateUtility() {
  return useApiMutation((payload: CreateUtilityPayload) => utilitiesApi.create(payload), { invalidates: AFFECTS.utilities });
}

export function useUpdateUtility() {
  return useApiMutation(({ id, payload }: { id: string; payload: UpdateUtilityPayload }) => utilitiesApi.update(id, payload), {
    invalidates: AFFECTS.utilities,
  });
}

export function useRemoveUtility() {
  return useApiMutation((id: string) => utilitiesApi.remove(id), { invalidates: AFFECTS.utilities });
}

export function useAddUtilityOption() {
  return useApiMutation(({ utilityId, name }: { utilityId: string; name: string }) => utilitiesApi.addOption(utilityId, name), {
    invalidates: AFFECTS.utilities,
  });
}

export function useRemoveUtilityOption() {
  return useApiMutation(
    ({ utilityId, optionId }: { utilityId: string; optionId: string }) => utilitiesApi.removeOption(utilityId, optionId),
    { invalidates: AFFECTS.utilities },
  );
}

export function useUpdateOptionAvailability() {
  return useApiMutation(
    ({ utilityId, optionId, payload }: { utilityId: string; optionId: string; payload: UpdateOptionAvailabilityPayload }) =>
      utilitiesApi.updateOptionAvailability(utilityId, optionId, payload),
    { invalidates: AFFECTS.utilities },
  );
}
