import { useState } from 'react';
import type { FormEvent } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/index';
import { useToast } from '@/hooks/useToast';
import { paymentsApi } from '@/api/payments';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketId: string;
  /** Called after a payment is recorded (e.g. to refresh the ticket). */
  onCreated?: () => void;
}

const EMPTY_PAYMENT_FORM: { amount: string; description: string; method: 'bank_transfer' | 'paystack' } = {
  amount: '',
  description: '',
  method: 'bank_transfer',
};

export function PaymentModal({ isOpen, onClose, ticketId, onCreated }: PaymentModalProps) {
  const [state, setState] = useState({ form: EMPTY_PAYMENT_FORM, submitting: false });
  const { form, submitting } = state;
  const { toast } = useToast();

  function handleClose() {
    setState({ form: EMPTY_PAYMENT_FORM, submitting: false });
    onClose();
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) return;
    setState((s) => ({ ...s, submitting: true }));
    try {
      const { payment, authorizationUrl } = await paymentsApi.create({
        ticketId,
        amount: Number(form.amount),
        method: form.method,
        description: form.description.trim() || 'Ticket payment',
      });
      toast({ type: 'success', message: `Payment ${payment.reference} initiated.` });
      // Paystack: hand the payer the hosted checkout in a new tab.
      if (authorizationUrl) window.open(authorizationUrl, '_blank', 'noopener');
      onCreated?.();
      handleClose();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Could not initiate the payment.' });
      setState((s) => ({ ...s, submitting: false }));
    }
  }

  const footer = (
    <>
      <Button variant="secondary" onClick={handleClose} disabled={submitting}>Cancel</Button>
      <Button type="submit" form="payment-form" loading={submitting} disabled={!form.amount || Number(form.amount) <= 0}>
        Initiate Payment
      </Button>
    </>
  );

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Initiate Payment" size="sm" footer={footer}>
      <form id="payment-form" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-text-primary" htmlFor="pay-amount">Amount (₦) *</label>
          <input
            id="pay-amount"
            type="number"
            className="py-2 px-3 border border-border-default rounded-md text-sm bg-bg-elevated text-text-primary h-9.5 transition-colors duration-100 ease-ui focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus)"
            value={form.amount}
            onChange={(e) => setState((s) => ({ ...s, form: { ...s.form, amount: e.target.value } }))}
            placeholder="0.00"
            min="1"
            step="0.01"
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-text-primary" htmlFor="pay-desc">Description</label>
          <textarea
            id="pay-desc"
            className="p-3 border border-border-default rounded-md text-sm font-[inherit] bg-bg-elevated text-text-primary resize-y transition-colors duration-100 ease-ui focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus)"
            value={form.description}
            onChange={(e) => setState((s) => ({ ...s, form: { ...s.form, description: e.target.value } }))}
            placeholder="Payment description…"
            rows={2}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label className="text-sm font-medium text-text-primary">Payment Method</label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
              <input
                type="radio"
                name="method"
                value="bank_transfer"
                checked={form.method === 'bank_transfer'}
                onChange={() => setState((s) => ({ ...s, form: { ...s.form, method: 'bank_transfer' } }))}
              />
              Bank Transfer
            </label>
            <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
              <input
                type="radio"
                name="method"
                value="paystack"
                checked={form.method === 'paystack'}
                onChange={() => setState((s) => ({ ...s, form: { ...s.form, method: 'paystack' } }))}
              />
              Paystack
            </label>
          </div>
        </div>
      </form>
    </Modal>
  );
}
