import {
  useApproveUtilityRequest,
  useCancelUtilityRequest,
  useCompleteUtilityRequest,
  useRejectUtilityRequest,
  useUpdateUtilityRequest,
} from '@/queries/utilityRequests';
import type { UpdateUtilityRequestPayload } from '@/api/utility-requests.js';
import { useToast } from '@/hooks/useToast.js';

/**
 * Each action toasts its own outcome and resolves to whether it succeeded. The mutation hooks
 * refresh the detail, the lists, the tab counts and utility availability on success.
 */
interface UseUtilityRequestActionsReturn {
  approveRequest: (requestId: string) => Promise<boolean>;
  rejectRequest: (requestId: string, reason: string) => Promise<boolean>;
  cancelRequest: (requestId: string) => Promise<boolean>;
  completeRequest: (requestId: string) => Promise<boolean>;
  updateRequest: (requestId: string, payload: UpdateUtilityRequestPayload) => Promise<boolean>;
  /** True while any of the actions above is in flight. */
  isPending: boolean;
}

export function useUtilityRequestActions(): UseUtilityRequestActionsReturn {
  const { toast } = useToast();
  const approve = useApproveUtilityRequest();
  const reject = useRejectUtilityRequest();
  const cancel = useCancelUtilityRequest();
  const complete = useCompleteUtilityRequest();
  const update = useUpdateUtilityRequest();

  async function run(action: () => Promise<unknown>, success: string, failure: string): Promise<boolean> {
    try {
      await action();
      toast({ type: 'success', message: success });
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error && err.message ? err.message : failure });
      return false;
    }
  }

  return {
    approveRequest: (id) => run(() => approve.mutateAsync(id), 'Request approved.', 'Failed to approve request.'),
    rejectRequest: (id, reason) =>
      run(() => reject.mutateAsync({ id, reason }), 'Request rejected.', 'Failed to reject request.'),
    cancelRequest: (id) => run(() => cancel.mutateAsync(id), 'Request cancelled.', 'Failed to cancel request.'),
    completeRequest: (id) =>
      run(() => complete.mutateAsync(id), 'Request marked as completed.', 'Failed to mark request completed.'),
    updateRequest: (id, payload) =>
      run(() => update.mutateAsync({ id, payload }), 'Request updated.', 'Failed to update request.'),
    isPending: approve.isPending || reject.isPending || cancel.isPending || complete.isPending || update.isPending,
  };
}
