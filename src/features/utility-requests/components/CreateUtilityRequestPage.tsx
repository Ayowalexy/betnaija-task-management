import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, ChevronLeft } from 'lucide-react';
import { Input } from '../../../components/ui/index.js';
import { Textarea } from '../../../components/ui/index.js';
import { Select } from '../../../components/ui/index.js';
import { Button } from '../../../components/ui/index.js';
import { Modal } from '../../../components/ui/index.js';
import { PageWrapper } from '../../../components/layout/PageWrapper.js';
import { useUtilityRequestStore } from '../../../store/utilityRequestStore.js';
import { useUtilityStore } from '../../../store/utilityStore.js';
import { useAuthStore } from '../../../store/authStore.js';
import { useToast } from '../../../hooks/useToast.js';
import { useModal } from '../../../hooks/useModal.js';
import { getDeptById, getDepartmentsForUtility } from '../../../mocks/departments.js';
import { getUtilityById } from '../../../mocks/utilities.js';
import type { UtilityRequest } from '../../../types/index.js';
import { createUtilityRequestSchema } from '../schemas.js';
import type { CreateUtilityRequestFormData } from '../schemas.js';
import { START_TIME_OPTIONS, DURATION_OPTIONS, computeEndTime, formatTimeLabel } from '../timeOptions.js';

interface UtilityPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  data: Partial<CreateUtilityRequestFormData>;
  isSubmitting: boolean;
}

function UtilityRequestPreview({ isOpen, onClose, onSubmit, data, isSubmitting }: UtilityPreviewProps) {
  const utility = data.utilityId ? getUtilityById(data.utilityId) : null;
  const option = utility?.options.find((o) => o.id === data.utilityOptionId);
  const dept = data.departmentId ? getDeptById(data.departmentId) : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Preview Request"
      size="md"
      footer={
        <div className="flex justify-between gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            <ChevronLeft size={16} /> Back to Edit
          </Button>
          <Button type="button" loading={isSubmitting} onClick={onSubmit}>
            Submit Request
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Utility</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{utility?.name || '—'}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Option</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{option?.name || '—'}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Department</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{dept?.name || '—'}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Date</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{data.date || '—'}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Time</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">
            {data.startTime ? formatTimeLabel(data.startTime) : '—'} – {data.endTime ? formatTimeLabel(data.endTime) : '—'}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Details</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{data.details || '—'}</span>
        </div>
      </div>
    </Modal>
  );
}

export function CreateUtilityRequestPage() {
  const navigate = useNavigate();
  const addRequest = useUtilityRequestStore((s) => s.addRequest);
  const utilities = useUtilityStore((s) => s.utilities);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();
  const previewModal = useModal();

  const availableUtilities = React.useMemo(
    () => utilities.filter((u) => u.status === 'active' && getDepartmentsForUtility(u.id).length > 0),
    [utilities],
  );
  const utilityOptions = availableUtilities.map((u) => ({ value: u.id, label: u.name }));

  const {
    register,
    handleSubmit,
    control,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<CreateUtilityRequestFormData>({
    resolver: zodResolver(createUtilityRequestSchema),
    defaultValues: {
      utilityId: '',
      departmentId: '',
      utilityOptionId: '',
      date: '',
      startTime: '',
      endTime: '',
      details: '',
    },
  });

  const [duration, setDuration] = React.useState('');

  const watchedValues = useWatch({ control });
  const selectedUtilityId = watchedValues.utilityId ?? '';
  const selectedUtility = selectedUtilityId ? getUtilityById(selectedUtilityId) : null;
  const departmentsForUtility = selectedUtilityId ? getDepartmentsForUtility(selectedUtilityId) : [];
  const optionChoices = (selectedUtility?.options ?? []).map((o) => ({ value: o.id, label: o.name }));
  const startTime = watchedValues.startTime ?? '';

  const prevUtilityIdRef = React.useRef(selectedUtilityId);

  // The department is whichever one manages the chosen utility — derived, not asked for.
  // Keyed on the resolved ids, so it is always kept in sync with the selected utility.
  const managingDeptKey = departmentsForUtility.map((d) => d.id).join(',');

  React.useEffect(() => {
    if (prevUtilityIdRef.current !== selectedUtilityId) {
      prevUtilityIdRef.current = selectedUtilityId;
      setValue('utilityOptionId', '');
    }
    const ids = managingDeptKey ? managingDeptKey.split(',') : [];
    const current = getValues('departmentId');
    if (ids.length === 1) {
      if (current !== ids[0]) setValue('departmentId', ids[0], { shouldValidate: true });
    } else if (!ids.includes(current)) {
      setValue('departmentId', '');
    }
  }, [selectedUtilityId, managingDeptKey, setValue, getValues]);

  React.useEffect(() => {
    if (!startTime || !duration) {
      setValue('endTime', '');
      return;
    }
    setValue('endTime', computeEndTime(startTime, Number(duration)), { shouldValidate: true });
  }, [startTime, duration, setValue]);

  function onSubmit(data: CreateUtilityRequestFormData) {
    if (!currentUser) return;
    const id = `ur${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    const newRequest: UtilityRequest = {
      id,
      utilityId: data.utilityId,
      utilityOptionId: data.utilityOptionId,
      departmentId: data.departmentId,
      requestorId: currentUser.id,
      date: data.date,
      startTime: data.startTime,
      endTime: data.endTime,
      details: data.details,
      status: 'pending',
      rejectionReason: null,
      createdAt: now,
      updatedAt: now,
      comments: [],
      log: [
        {
          id: `url-${id}-1`,
          timestamp: now,
          actorId: currentUser.id,
          action: 'created',
          note: null,
        },
      ],
    };
    addRequest(newRequest);
    toast({ type: 'success', message: 'Utility request submitted.' });
    previewModal.close();
    navigate(`/utility-requests/${id}`);
  }

  return (
    <PageWrapper title="New Utility Request" subtitle="Request the use of an organization utility">
      <div className="flex justify-center py-8 px-4 min-h-full bg-bg-base">
        <div className="w-full max-w-180 bg-bg-elevated border border-border-default rounded-xl shadow-(--shadow-md) overflow-hidden">
          <div className="[@media(max-width:600px)]:pl-5 [@media(max-width:600px)]:pr-5 pt-8 pb-6 px-8">
            <h1 className="text-xl font-bold text-text-primary mb-1">Request a Utility</h1>
            <p className="text-sm text-text-tertiary m-0">Pick a utility, choose an option, and enter when you need it</p>
          </div>
          <hr className="m-0 border-0 border-t border-t-border-default" />

          <form className="flex flex-col gap-6 p-8 [@media(max-width:600px)]:pl-5 [@media(max-width:600px)]:pr-5" noValidate>
            <Controller
              name="utilityId"
              control={control}
              render={({ field }) => (
                <Select
                  label="Utility *"
                  options={utilityOptions}
                  placeholder="Select a utility…"
                  error={errors.utilityId?.message}
                  {...field}
                />
              )}
            />

            {selectedUtilityId && (
              <div className="grid grid-cols-[1fr_1fr] gap-4 [@media(max-width:600px)]:grid-cols-[1fr]">
                <Controller
                  name="utilityOptionId"
                  control={control}
                  render={({ field }) => (
                    <Select
                      label="Option *"
                      options={optionChoices}
                      placeholder="Select an option…"
                      error={errors.utilityOptionId?.message}
                      {...field}
                    />
                  )}
                />
                {departmentsForUtility.length > 1 ? (
                  <Controller
                    name="departmentId"
                    control={control}
                    render={({ field }) => (
                      <Select
                        label="Department *"
                        options={departmentsForUtility.map((d) => ({ value: d.id, label: d.name }))}
                        placeholder="Select a department…"
                        error={errors.departmentId?.message}
                        {...field}
                      />
                    )}
                  />
                ) : (
                  <div className="flex flex-col gap-1">
                    <span className="text-sm font-medium text-text-primary">Department (manages this utility)</span>
                    <span className="flex items-center h-10 py-0 px-3 bg-bg-subtle border border-border-default rounded-md text-sm text-text-secondary">
                      {departmentsForUtility[0]?.name ?? 'No department manages this utility'}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-[1fr_1fr_1fr] gap-4 [@media(max-width:600px)]:grid-cols-[1fr]">
              <Input
                label="Date *"
                type="date"
                error={errors.date?.message}
                {...register('date')}
              />
              <Controller
                name="startTime"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Start Time *"
                    options={START_TIME_OPTIONS}
                    placeholder="Select a start time…"
                    error={errors.startTime?.message}
                    {...field}
                  />
                )}
              />
              <Select
                label="Duration *"
                options={DURATION_OPTIONS}
                placeholder="Select a duration…"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                error={errors.endTime?.message}
              />
            </div>

            {startTime && duration && (
              <div className="flex flex-col gap-1">
                <span className="text-sm font-medium text-text-primary">Ends at</span>
                <span className="flex items-center h-10 py-0 px-3 bg-bg-subtle border border-border-default rounded-md text-sm text-text-secondary">{formatTimeLabel(computeEndTime(startTime, Number(duration)))}</span>
              </div>
            )}

            <Textarea
              label="Details *"
              placeholder="Add any extra details the approver should know…"
              rows={4}
              error={errors.details?.message}
              {...register('details')}
            />

            <div className="flex gap-3 justify-end border-t border-t-border-default pt-4">
              <Button type="button" variant="secondary" onClick={() => navigate('/utility-requests')}>
                Cancel
              </Button>
              <Button type="button" onClick={handleSubmit((_data) => previewModal.open())}>
                <Eye size={16} /> Preview &amp; Submit
              </Button>
            </div>
          </form>
        </div>
      </div>

      <UtilityRequestPreview
        isOpen={previewModal.isOpen}
        onClose={previewModal.close}
        onSubmit={handleSubmit(onSubmit)}
        data={watchedValues}
        isSubmitting={isSubmitting}
      />
    </PageWrapper>
  );
}
