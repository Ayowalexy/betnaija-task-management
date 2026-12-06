import { create } from 'zustand';
import type { Payment } from '../types/index.js';
import { PAYMENTS } from '../mocks/payments.js';

export interface NewPaymentInput {
  ticketId: string;
  amount: number;
  method: Payment['method'];
  description: string;
  initiatedBy: string;
}

interface PaymentStore {
  payments: Payment[];
  /** Records a new pending payment (from a ticket's Initiate Payment) and returns it. */
  addPayment: (input: NewPaymentInput) => Payment;
  completePayment: (id: string) => void;
  failPayment: (id: string) => void;
}

/** Mock payments — Complete/Fail on the Payments page update this in memory only. */
export const usePaymentStore = create<PaymentStore>((set, get) => ({
  payments: PAYMENTS,

  addPayment: (input) => {
    const year = new Date().getFullYear();
    // Next free FD-PAY-<year>-NNNN reference, like the API's collision-free references.
    const used = get().payments
      .map((p) => /^FD-PAY-(\d{4})-(\d+)$/.exec(p.reference))
      .filter((m): m is RegExpExecArray => !!m && Number(m[1]) === year)
      .map((m) => Number(m[2]));
    const seq = (used.length ? Math.max(...used) : 0) + 1;
    const payment: Payment = {
      id: `pay-${Date.now()}`,
      currency: 'NGN',
      status: 'pending',
      initiatedAt: new Date().toISOString(),
      completedAt: null,
      reference: `FD-PAY-${year}-${String(seq).padStart(4, '0')}`,
      ...input,
    };
    set((state) => ({ payments: [payment, ...state.payments] }));
    return payment;
  },

  completePayment: (id: string) => {
    set((state) => ({
      payments: state.payments.map((p) =>
        p.id === id && p.status === 'pending' ? { ...p, status: 'completed', completedAt: new Date().toISOString() } : p
      ),
    }));
  },

  failPayment: (id: string) => {
    set((state) => ({
      payments: state.payments.map((p) => (p.id === id && p.status === 'pending' ? { ...p, status: 'failed' } : p)),
    }));
  },
}));
