import { useEffect, useState, type ReactElement } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '@/components/ui/index.js';
import { Button } from '@/components/ui/index.js';
import { Input } from '@/components/ui/index.js';
import { Textarea } from '@/components/ui/index.js';
import { Select } from '@/components/ui/index.js';
import type { UtilityRequest } from '@/types/index.js';
import { utilitiesApi } from '@/api/utilities.js';
import { editUtilityRequestSchema } from '../schemas.js';
import type { EditUtilityRequestFormData } from '../schemas.js';
import { START_TIME_OPTIONS, DURATION_OPTIONS, computeEndTime } from '../timeOptions.js';
import { hhmm } from '../types.js';
import { optionChoice } from '../optionAvailability.js';

function minutesBetween(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  return eh * 60 + em - (sh * 60 + sm);
}

function closestDuration(minutes: number): string {
  if (minutes <= 0) return '';
  const closest = DURATION_OPTIONS.reduce((best, opt) =>
    Math.abs(Number(opt.value) - minutes) < Math.abs(Number(best.value) - minutes) ? opt : best,
  );
  return closest.value;
}

interface EditUtilityRequestModalProps {
  isOpen: boolean;
  onClose: () => void;
  request: UtilityRequest;
  /** Resolves to whether the save went through; the modal stays open on failure. */
  onSave: (data: EditUtilityRequestFormData) => Promise<boolean>;
}

export function EditUtilityRequestModal({
  isOpen,
  onClose,
  request,
  onSave,
}: EditUtilityRequestModalProps): ReactElement {
  const [optionChoices, setOptionChoices] = useState<{ value: string; label: string; disabled?: boolean }[]>([]);
  const startTimeValue = hhmm(request.startTime);
  const endTimeValue = hhmm(request.endTime);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    utilitiesApi.get(request.utilityId)
      .then((utility) => {
        if (cancelled) return;
        // Unavailable options can't be switched to — but the one already booked stays selectable.
        setOptionChoices(utility.options.map((o) => {
          const choice = optionChoice(o);
          return o.id === request.utilityOptionId ? { ...choice, disabled: false } : choice;
        }));
      })
      .catch(() => {
        if (!cancelled && request.utilityOptionName) {
          setOptionChoices([{ value: request.utilityOptionId, label: request.utilityOptionName }]);
        }
      });
    return () => { cancelled = true; };
  }, [isOpen, request.utilityId, request.utilityOptionId, request.utilityOptionName]);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<EditUtilityRequestFormData>({
    resolver: zodResolver(editUtilityRequestSchema),
    values: {
      utilityOptionId: request.utilityOptionId,
      date: request.date,
      startTime: startTimeValue,
      endTime: endTimeValue,
      details: request.details ?? '',
    },
  });

  const [duration, setDuration] = useState(() =>
    closestDuration(minutesBetween(startTimeValue, endTimeValue)),
  );
  const startTime = useWatch({ control, name: 'startTime' });

  useEffect(() => {
    setDuration(closestDuration(minutesBetween(startTimeValue, endTimeValue)));
  }, [request.id, startTimeValue, endTimeValue]);

  useEffect(() => {
    if (!startTime || !duration) return;
    setValue('endTime', computeEndTime(startTime, Number(duration)), { shouldValidate: true });
  }, [startTime, duration, setValue]);

  function handleClose(): void {
    reset();
    onClose();
  }

  async function onSubmit(data: EditUtilityRequestFormData): Promise<void> {
    if (await onSave(data)) handleClose();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Edit Request"
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="edit-utility-request-form" loading={isSubmitting}>
            Save Changes
          </Button>
        </>
      }
    >
      <form className="flex flex-col gap-4"
        id="edit-utility-request-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <Controller
          name="utilityOptionId"
          control={control}
          render={({ field }) => (
            <Select
              label="Option"
              options={optionChoices}
              placeholder="Select an option…"
              error={errors.utilityOptionId?.message}
              {...field}
            />
          )}
        />

        <div className="grid grid-cols-[1fr_1fr_1fr] gap-3">
          <Input label="Date" type="date" error={errors.date?.message} {...register('date')} />
          <Controller
            name="startTime"
            control={control}
            render={({ field }) => (
              <Select
                label="Start Time"
                options={START_TIME_OPTIONS}
                placeholder="Select a start time…"
                error={errors.startTime?.message}
                {...field}
              />
            )}
          />
          <Select
            label="Duration"
            options={DURATION_OPTIONS}
            placeholder="Select a duration…"
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            error={errors.endTime?.message}
          />
        </div>

        <Textarea
          label="Details"
          rows={4}
          error={errors.details?.message}
          {...register('details')}
        />
      </form>
    </Modal>
  );
}
