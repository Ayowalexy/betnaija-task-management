import React, { useState } from 'react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/index';
import { useToast } from '../../../hooks/useToast';

interface PaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticketId: string;
}

export function PaymentModal({ isOpen, onClose, ticketId: _ticketId }: PaymentModalProps) {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [method, setMethod] = useState<'bank_transfer' | 'paystack'>('bank_transfer');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  function handleClose() {
    setAmount('');
    setDescription('');
    setMethod('bank_transfer');
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) return;
    setLoading(true);
    // Simulate async operation
    await new Promise<void>((res) => setTimeout(res, 800));
    toast({ type: 'success', message: 'Payment initiated successfully.' });
    setLoading(false);
    handleClose();
  }

  const footer = (
    <>
      <Button variant="secondary" onClick={handleClose} disabled={loading}>Cancel</Button>
      <Button type="submit" form="payment-form" loading={loading} disabled={!amount || Number(amount) <= 0}>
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
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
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
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
                checked={method === 'bank_transfer'}
                onChange={() => setMethod('bank_transfer')}
              />
              Bank Transfer
            </label>
            <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer">
              <input
                type="radio"
                name="method"
                value="paystack"
                checked={method === 'paystack'}
                onChange={() => setMethod('paystack')}
              />
              Paystack
            </label>
          </div>
        </div>
      </form>
    </Modal>
  );
}
