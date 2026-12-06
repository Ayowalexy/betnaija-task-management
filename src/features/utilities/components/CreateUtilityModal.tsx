import type { ReactElement } from 'react';
import { useForm, Controller, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../../../components/ui/index.js';
import { Button } from '../../../components/ui/index.js';
import { Input } from '../../../components/ui/index.js';
import { Textarea } from '../../../components/ui/index.js';
import { Select } from '../../../components/ui/index.js';
import { Checkbox } from '../../../components/ui/index.js';
import { useToast } from '../../../hooks/useToast.js';
import { useUtilityStore } from '../../../store/utilityStore.js';
import type { CalendarProvider, CalendarSyncMode, Utility } from '../../../types/index.js';
import { createUtilitySchema } from '../schemas.js';
import type { CreateUtilityFormData } from '../schemas.js';

interface CreateUtilityModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PROVIDER_OPTIONS = [
  { value: 'google', label: 'Google Calendar' },
  { value: 'outlook', label: 'Microsoft Outlook / 365' },
  { value: 'ics', label: 'Other (iCal / ICS feed)' },
];

const SYNC_MODE_OPTIONS = [
  { value: 'meeting', label: 'Create a meeting & invite attendees (shows on their availability)' },
  { value: 'event', label: 'Create a calendar event/block only' },
];

export function CreateUtilityModal({ isOpen, onClose }: CreateUtilityModalProps): ReactElement {
  const { toast } = useToast();
  const addUtility = useUtilityStore((s) => s.addUtility);

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<CreateUtilityFormData>({
    resolver: zodResolver(createUtilitySchema),
    defaultValues: {
      name: '',
      description: '',
      options: [{ name: '' }],
      calendarEnabled: false,
      calendarProvider: '',
      calendarAddress: '',
      calendarSyncMode: '',
    },
  });

  const { fields: optionFields, append: appendOption, remove: removeOption } = useFieldArray({
    control,
    name: 'options',
  });

  const calendarEnabled = useWatch({ control, name: 'calendarEnabled' });

  function handleClose(): void {
    reset();
    onClose();
  }

  function onSubmit(data: CreateUtilityFormData): void {
    const id = `util-${Date.now()}`;
    const now = new Date().toISOString();
    const newUtility: Utility = {
      id,
      name: data.name,
      description: data.description,
      options: data.options.map((opt, i) => ({
        id: `opt-${id}-${i}`,
        name: opt.name,
        isAvailable: true,
        unavailableUntil: null,
        unavailableReason: null,
      })),
      calendar: data.calendarEnabled
        ? {
            enabled: true,
            provider: data.calendarProvider as CalendarProvider,
            calendarAddress: data.calendarAddress,
            syncMode: data.calendarSyncMode as CalendarSyncMode,
          }
        : { enabled: false, provider: null, calendarAddress: '', syncMode: null },
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    addUtility(newUtility);
    toast({ type: 'success', message: 'Utility created successfully' });
    handleClose();
  }

  const footer = (
    <>
      <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
        Cancel
      </Button>
      <Button type="submit" form="create-utility-form" loading={isSubmitting}>
        Create Utility
      </Button>
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Create Utility"
      size="lg"
      footer={footer}
    >
      <form
        id="create-utility-form"
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-4"
        noValidate
      >
        {/* Utility Name */}
        <Input
          label="Utility Name"
          placeholder="e.g. Meeting Rooms"
          error={errors.name?.message}
          {...register('name')}
        />

        {/* Description */}
        <Textarea
          label="Description"
          placeholder="Describe what this utility is used for..."
          rows={2}
          {...register('description')}
        />

        {/* Options */}
        <div className="flex flex-col gap-1 border-b border-b-border-default pt-2 pb-3">
          <p className="text-sm font-semibold text-text-primary m-0">Options</p>
          <p className="text-xs text-text-tertiary m-0">
            Add the individual items requesters can choose from, e.g. Meeting Room 1, Meeting Room 2.
          </p>
        </div>

        <div className="flex flex-col gap-2">
          {optionFields.map((field, index) => (
            <div key={field.id} className="flex items-center gap-2 [&>*:first-child]:flex-1">
              <Input
                placeholder={`Option ${index + 1}, e.g. Meeting Room ${index + 1}`}
                error={errors.options?.[index]?.name?.message}
                {...register(`options.${index}.name`)}
              />
              <button
                type="button"
                className="inline-flex items-center justify-center w-9 h-9 shrink-0 border-0 rounded-sm bg-transparent text-text-tertiary cursor-pointer transition-colors duration-150 ease-ui [&:hover:not(:disabled)]:bg-error-bg [&:hover:not(:disabled)]:text-error disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={() => removeOption(index)}
                disabled={optionFields.length === 1}
                aria-label={`Remove option ${index + 1}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        {errors.options?.message && <span className="text-xs text-error">{errors.options.message}</span>}

        <Button type="button" variant="secondary" size="sm" onClick={() => appendOption({ name: '' })}>
          <Plus size={14} /> Add Option
        </Button>

        {/* Calendar Integration */}
        <div className="flex flex-col gap-1 border-b border-b-border-default pt-2 pb-3">
          <p className="text-sm font-semibold text-text-primary m-0">Calendar Integration</p>
          <p className="text-xs text-text-tertiary m-0">
            Optional. Sync bookings of this utility to a calendar so everyone involved can see availability.
          </p>
        </div>

        <Controller
          name="calendarEnabled"
          control={control}
          render={({ field }) => (
            <Checkbox
              label="Enable calendar integration"
              checked={field.value}
              onChange={(e) => field.onChange(e.target.checked)}
            />
          )}
        />

        {calendarEnabled && (
          <div className="flex flex-col gap-4 p-4 border border-border-default rounded-md bg-bg-subtle">
            <Controller
              name="calendarProvider"
              control={control}
              render={({ field }) => (
                <Select
                  label="Calendar Provider"
                  placeholder="Select provider"
                  options={PROVIDER_OPTIONS}
                  error={errors.calendarProvider?.message}
                  {...field}
                />
              )}
            />

            <Input
              label="Calendar Address / ID"
              placeholder="e.g. meetingrooms@company.com"
              error={errors.calendarAddress?.message}
              {...register('calendarAddress')}
            />

            <Controller
              name="calendarSyncMode"
              control={control}
              render={({ field }) => (
                <Select
                  label="Sync Behavior"
                  placeholder="Select sync behavior"
                  options={SYNC_MODE_OPTIONS}
                  error={errors.calendarSyncMode?.message}
                  {...field}
                />
              )}
            />
          </div>
        )}
      </form>
    </Modal>
  );
}
