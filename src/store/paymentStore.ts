import { create } from 'zustand';
import type { Payment } from '../types/index.js';
import { PAYMENTS } from '../mocks/payments.js';

interface PaymentStore {
  payments: Payment[];
  completePayment: (id: string) => void;
  failPayment: (id: string) => void;
}

/** Mock payments — Complete/Fail on the Payments page update this in memory only. */
export const usePaymentStore = create<PaymentStore>((set) => ({
  payments: PAYMENTS,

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
