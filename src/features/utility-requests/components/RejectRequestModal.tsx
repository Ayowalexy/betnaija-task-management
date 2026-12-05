import type { ReactElement } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '@/components/ui/index.js';
import { Button } from '@/components/ui/index.js';
import { Textarea } from '@/components/ui/index.js';
import { rejectUtilityRequestSchema } from '../schemas.js';
import type { RejectUtilityRequestFormData } from '../schemas.js';

interface RejectRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Resolves to whether the rejection went through; the modal stays open on failure. */
  onReject: (reason: string) => Promise<boolean>;
}

export function RejectRequestModal({ isOpen, onClose, onReject }: RejectRequestModalProps): ReactElement {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RejectUtilityRequestFormData>({
    resolver: zodResolver(rejectUtilityRequestSchema),
    defaultValues: { reason: '' },
  });

  function handleClose(): void {
    reset();
    onClose();
  }

  async function onSubmit(data: RejectUtilityRequestFormData): Promise<void> {
    if (await onReject(data.reason.trim())) handleClose();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Reject Request"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button variant="danger" type="submit" form="reject-request-form" loading={isSubmitting}>
            Reject Request
          </Button>
        </>
      }
    >
      <form id="reject-request-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Textarea
          label="Reason for rejection"
          placeholder="Let the requester know why this can't be approved…"
          rows={4}
          error={errors.reason?.message}
          {...register('reason')}
        />
      </form>
    </Modal>
  );
}
