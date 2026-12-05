import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { paymentsApi } from '@/api/payments';
import type { CreatePaymentPayload } from '@/api/payments';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

type ListParams = Parameters<typeof paymentsApi.list>[0];

export function usePayments(params: ListParams) {
  return useQuery({ queryKey: qk.payments.list(params), queryFn: () => paymentsApi.list(params), placeholderData: keepPreviousData });
}

export function useCreatePayment() {
  return useApiMutation((payload: CreatePaymentPayload) => paymentsApi.create(payload), { invalidates: AFFECTS.payments });
}

export function useCompletePayment() {
  return useApiMutation((id: string) => paymentsApi.complete(id), { invalidates: AFFECTS.payments });
}

export function useFailPayment() {
  return useApiMutation((id: string) => paymentsApi.fail(id), { invalidates: AFFECTS.payments });
}
