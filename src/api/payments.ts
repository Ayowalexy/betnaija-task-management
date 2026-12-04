import { apiGet, apiPost, apiPatch } from '../lib/apiClient';
import type { Payment, PaymentStatus } from '../types/index';
import type { PaginatedResponse } from './tickets';

export interface CreatePaymentPayload {
  ticketId: string;
  amount: number;
  currency?: string;
  method: 'bank_transfer' | 'paystack' | 'cash';
  description?: string;
}

export type PaymentCounts = Record<PaymentStatus | 'all', number>;

/** Postgres decimals arrive as strings — normalise so callers can do arithmetic/formatting. */
const toPayment = (p: Payment): Payment => ({ ...p, amount: Number(p.amount) });

export const paymentsApi = {
  list: async (params?: {
    page?: number;
    limit?: number;
    status?: string;
    ticketId?: string;
    search?: string;
  }): Promise<PaginatedResponse<Payment> & { counts: PaymentCounts }> => {
    const res = await apiGet<PaginatedResponse<Payment> & { counts: PaymentCounts }>('/payments', { params });
    return { ...res, data: res.data.map(toPayment) };
  },

  get: async (id: string): Promise<Payment> => toPayment(await apiGet<Payment>(`/payments/${id}`)),

  /** Paystack payments also return the hosted checkout URL. */
  create: async (payload: CreatePaymentPayload): Promise<{ payment: Payment; authorizationUrl?: string }> => {
    const res = await apiPost<Payment | { payment: Payment; authorizationUrl: string }>('/payments', payload);
    return 'payment' in res ? { payment: toPayment(res.payment), authorizationUrl: res.authorizationUrl } : { payment: toPayment(res) };
  },

  complete: async (id: string): Promise<Payment> => toPayment(await apiPatch<Payment>(`/payments/${id}/complete`)),

  fail: async (id: string): Promise<Payment> => toPayment(await apiPatch<Payment>(`/payments/${id}/fail`)),
};
