import { useState } from 'react';
import { useUtilityRequestStore } from '@/store/utilityRequestStore.js';
import { useUtilityStore } from '@/store/utilityStore.js';
import { useAuthStore } from '@/store/authStore.js';
import { useToast } from '@/hooks/useToast.js';
import type { UtilityRequest, UtilityRequestLogEntry, User } from '@/types/index.js';
import { isOptionAvailable, optionLabel } from '../optionAvailability.js';

/** What the requestor may change on an open request (same shape as the API's PATCH body). */
export interface UpdateUtilityRequestPayload {
  utilityOptionId?: string;
  date?: string;
  startTime?: string;
  endTime?: string;
  details?: string;
}

/**
 * Each action toasts its own outcome and resolves to whether it succeeded. On main the "server"
 * is the mock stores: the rules below mirror utility-requests.service.ts in the API build —
 * approve/reject/complete need a root admin or the head of the request's department, edit/cancel
 * are the requestor's alone while pending or approved, and approving holds the booked option until
 * the booking ends (completing or cancelling an approved booking frees it again).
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

const MOCK_LATENCY_MS = 250;
const wait = () => new Promise((r) => setTimeout(r, MOCK_LATENCY_MS));

function getRequest(id: string): UtilityRequest {
  const request = useUtilityRequestStore.getState().requests.find((r) => r.id === id);
  if (!request) throw new Error(`Utility request ${id} not found`);
  return request;
}

function assertApprover(request: UtilityRequest, user: User): void {
  const ok = user.role === 'root_admin' || (user.role === 'dept_head' && user.departmentId === request.departmentId);
  if (!ok) throw new Error('Only a root admin or the head of the managing department can do this');
}

/** Throws the API's "unavailable" message when the option can't be booked right now. */
export function assertOptionBookable(utilityId: string, optionId: string): void {
  const option = useUtilityStore.getState().utilities.find((u) => u.id === utilityId)?.options.find((o) => o.id === optionId);
  if (!option) throw new Error(`Option ${optionId} not found for this utility`);
  if (!isOptionAvailable(option)) throw new Error(`"${optionLabel(option).replace(' — unavailable', '" is unavailable')}.`);
}

function bookOption(request: UtilityRequest): void {
  useUtilityStore.getState().setOptionAvailability(request.utilityId, request.utilityOptionId, {
    isAvailable: false,
    unavailableUntil: new Date(`${request.date}T${request.endTime}`).toISOString(),
    unavailableReason: `Booked via request ${request.id}`,
  });
}

function releaseOption(request: UtilityRequest): void {
  useUtilityStore.getState().setOptionAvailability(request.utilityId, request.utilityOptionId, {
    isAvailable: true,
    unavailableUntil: null,
    unavailableReason: null,
  });
}

export function useUtilityRequestActions(): UseUtilityRequestActionsReturn {
  const { toast } = useToast();
  const currentUser = useAuthStore((s) => s.currentUser);
  const [pending, setPending] = useState(0);

  function pushLog(requestId: string, entry: Omit<UtilityRequestLogEntry, 'id' | 'timestamp' | 'actorId'>): void {
    if (!currentUser) return;
    useUtilityRequestStore.getState().addLogEntry(requestId, {
      id: `url-${requestId}-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actorId: currentUser.id,
      ...entry,
    });
  }

  async function run(action: (user: User) => void, success: string, failure: string): Promise<boolean> {
    setPending((n) => n + 1);
    try {
      await wait();
      if (!currentUser) throw new Error('You are signed out.');
      action(currentUser);
      toast({ type: 'success', message: success });
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error && err.message ? err.message : failure });
      return false;
    } finally {
      setPending((n) => n - 1);
    }
  }

  const { updateRequest: patch } = useUtilityRequestStore.getState();

  return {
    approveRequest: (id) =>
      run((user) => {
        const request = getRequest(id);
        assertApprover(request, user);
        if (request.status !== 'pending') throw new Error('Can only approve a pending request');
        patch(id, { status: 'approved' });
        pushLog(id, { action: 'approved', note: null });
        bookOption(request);
      }, 'Request approved.', 'Failed to approve request.'),

    rejectRequest: (id, reason) =>
      run((user) => {
        const request = getRequest(id);
        assertApprover(request, user);
        if (request.status !== 'pending') throw new Error('Can only reject a pending request');
        patch(id, { status: 'rejected', rejectionReason: reason });
        pushLog(id, { action: 'rejected', note: reason });
      }, 'Request rejected.', 'Failed to reject request.'),

    cancelRequest: (id) =>
      run((user) => {
        const request = getRequest(id);
        if (request.requestorId !== user.id) throw new Error('Only the requestor can cancel this request');
        if (request.status !== 'pending' && request.status !== 'approved') {
          throw new Error('Can only cancel a request while it is pending or approved');
        }
        patch(id, { status: 'cancelled' });
        pushLog(id, { action: 'cancelled', note: null });
        if (request.status === 'approved') releaseOption(request);
      }, 'Request cancelled.', 'Failed to cancel request.'),

    completeRequest: (id) =>
      run((user) => {
        const request = getRequest(id);
        assertApprover(request, user);
        if (request.status !== 'approved') throw new Error('Can only complete an approved request');
        patch(id, { status: 'completed' });
        pushLog(id, { action: 'completed', note: null });
        releaseOption(request);
      }, 'Request marked as completed.', 'Failed to mark request completed.'),

    updateRequest: (id, payload) =>
      run((user) => {
        const request = getRequest(id);
        if (request.requestorId !== user.id) throw new Error('Only the requestor can edit this request');
        if (request.status !== 'pending' && request.status !== 'approved') {
          throw new Error('Can only edit a request while it is pending or approved');
        }
        if (payload.utilityOptionId && payload.utilityOptionId !== request.utilityOptionId) {
          assertOptionBookable(request.utilityId, payload.utilityOptionId);
        }
        const nextStart = payload.startTime ?? request.startTime;
        const nextEnd = payload.endTime ?? request.endTime;
        if (nextEnd <= nextStart) throw new Error('endTime must be after startTime');
        patch(id, payload);
        pushLog(id, { action: 'updated', note: 'Request details updated by requester.' });
      }, 'Request updated.', 'Failed to update request.'),

    isPending: pending > 0,
  };
}
