import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { QueryKey, UseMutationOptions } from '@tanstack/react-query';
import { qk } from './keys';

/**
 * Which cached areas a change in one area can affect. Invalidating an area refreshes every
 * active query under its prefix (lists, details, counts); inactive ones refetch when next used.
 */
export const AFFECTS = {
  tickets: [qk.tickets.all, qk.insights.all, qk.analytics.all, qk.profile.stats(), qk.payments.all],
  comments: [qk.tickets.all],
  payments: [qk.payments.all, qk.tickets.all, qk.insights.all, qk.analytics.all],
  users: [qk.users.all, qk.departments.all, qk.profile.stats()],
  departments: [qk.departments.all, qk.users.all, qk.utilities.all, qk.tickets.all],
  utilities: [qk.utilities.all, qk.utilityRequests.all, qk.departments.all],
  utilityRequests: [qk.utilityRequests.all, qk.utilities.all, qk.insights.all, qk.profile.stats()],
  roster: [qk.roster.all],
  notifications: [qk.notifications.all],
  profile: [qk.profile.all, qk.users.all],
  sessions: [qk.profile.sessions()],
  settings: [qk.settings.all],
  reports: [qk.reports.all],
} satisfies Record<string, QueryKey[]>;

type Options<TData, TVars> = Omit<UseMutationOptions<TData, Error, TVars>, 'mutationFn'> & {
  /** Areas to refresh after success (see AFFECTS). */
  invalidates: QueryKey[];
};

/** A mutation that refreshes the affected cache areas once it succeeds. */
export function useApiMutation<TData, TVars = void>(
  mutationFn: (vars: TVars) => Promise<TData>,
  { invalidates, onSuccess, ...options }: Options<TData, TVars>,
) {
  const queryClient = useQueryClient();
  return useMutation<TData, Error, TVars>({
    mutationFn,
    ...options,
    onSuccess: async (data, vars, onMutateResult, context) => {
      await Promise.all(invalidates.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
      await onSuccess?.(data, vars, onMutateResult, context);
    },
  });
}
