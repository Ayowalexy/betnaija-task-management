import { utilityRequestsApi } from '@/api/utility-requests.js';
import { useToast } from '@/hooks/useToast.js';

/** Each action toasts its own outcome and resolves to whether it succeeded. */
interface UseUtilityRequestActionsReturn {
  approveRequest: (requestId: string) => Promise<boolean>;
  rejectRequest: (requestId: string, reason: string) => Promise<boolean>;
  cancelRequest: (requestId: string) => Promise<boolean>;
  completeRequest: (requestId: string) => Promise<boolean>;
}

export function useUtilityRequestActions(onRefresh: () => void): UseUtilityRequestActionsReturn {
  const { toast } = useToast();

  async function approveRequest(requestId: string): Promise<boolean> {
    try {
      await utilityRequestsApi.approve(requestId);
      toast({ type: 'success', message: 'Request approved.' });
      onRefresh();
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to approve request.' });
      return false;
    }
  }

  async function rejectRequest(requestId: string, reason: string): Promise<boolean> {
    try {
      await utilityRequestsApi.reject(requestId, reason);
      toast({ type: 'success', message: 'Request rejected.' });
      onRefresh();
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to reject request.' });
      return false;
    }
  }

  async function cancelRequest(requestId: string): Promise<boolean> {
    try {
      await utilityRequestsApi.cancel(requestId);
      toast({ type: 'success', message: 'Request cancelled.' });
      onRefresh();
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to cancel request.' });
      return false;
    }
  }

  async function completeRequest(requestId: string): Promise<boolean> {
    try {
      await utilityRequestsApi.complete(requestId);
      toast({ type: 'success', message: 'Request marked as completed.' });
      onRefresh();
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to mark request completed.' });
      return false;
    }
  }

  return { approveRequest, rejectRequest, cancelRequest, completeRequest };
}
