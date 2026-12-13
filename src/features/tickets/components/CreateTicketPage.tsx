import { cn } from '@/lib/cn';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Upload, X, FileText, Image, File, ChevronLeft, Eye, Paperclip } from 'lucide-react';
import { Input } from '../../../components/ui/index';
import { Textarea } from '../../../components/ui/index';
import { Select } from '../../../components/ui/index';
import { Button } from '../../../components/ui/index';
import { Modal } from '../../../components/ui/index';
import { PageWrapper } from '../../../components/layout/PageWrapper';
import { useTicketStore } from '../../../store/ticketStore';
import { useAuthStore } from '../../../store/authStore';
import { pushNotification } from '../../../store/notificationStore';
import { useToast } from '../../../hooks/useToast';
import { useModal } from '../../../hooks/useModal';
import { DEPARTMENTS, getDeptById } from '../../../mocks/departments';
import type { Ticket } from '../../../types/index';
import { createTicketSchema, OTHER_REQUEST_TYPE_ID } from '../schemas';
import type { CreateTicketFormData } from '../schemas';
import { TicketPriorityBadge } from './TicketPriorityBadge';

const DEPT_OPTIONS = DEPARTMENTS.map((d) => ({ value: d.id, label: d.name }));
const MAX_FILES = 10;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function getRequestTypeOptions(deptId: string) {
  const dept = getDeptById(deptId);
  const presetOptions = (dept?.requestTypes ?? []).map((rt) => ({ value: rt.id, label: rt.name }));
  return [...presetOptions, { value: OTHER_REQUEST_TYPE_ID, label: 'Other (custom request)' }];
}

function formatMs(ms: number): string {
  if (ms < 60 * 60 * 1000) return `${Math.round(ms / 60000)}m`;
  if (ms < 24 * 60 * 60 * 1000) return `${Math.round(ms / 3600000)}h`;
  return `${Math.round(ms / 86400000)}d`;
}

function getFileIcon(type: string) {
  if (type === 'application/pdf') return <FileText size={14} color="var(--color-error)" />;
  if (type.startsWith('image/')) return <Image size={14} color="var(--color-priority-low)" />;
  if (type.includes('word') || type.includes('document')) return <File size={14} color="var(--color-primary)" />;
  return <File size={14} color="var(--color-text-tertiary)" />;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface FileListProps {
  files: File[];
  onRemove: (index: number) => void;
}

function FileList({ files, onRemove }: FileListProps) {
  if (!files.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {files.map((f, i) => (
        <div key={`${f.name}-${i}`} className="flex items-center gap-2 py-2 px-3 bg-bg-subtle border border-border-default rounded-md text-xs">
          {getFileIcon(f.type)}
          <span className="flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-text-primary font-medium">{f.name}</span>
          <span className="text-text-tertiary shrink-0">{formatBytes(f.size)}</span>
          <button type="button" className="flex items-center justify-center bg-transparent border-0 cursor-pointer text-text-tertiary p-1 rounded-sm shrink-0 transition-colors duration-100 ease-ui hover:text-error hover:bg-error-bg" onClick={() => onRemove(i)} aria-label={`Remove ${f.name}`}>
            <X size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}

interface SLAInfoBannerProps {
  deptId: string;
  requestTypeId?: string;
}

function SLAInfoBanner({ deptId, requestTypeId }: SLAInfoBannerProps) {
  const dept = getDeptById(deptId);
  if (!dept) return null;
  const requestType =
    requestTypeId && requestTypeId !== OTHER_REQUEST_TYPE_ID
      ? dept.requestTypes.find((rt) => rt.id === requestTypeId)
      : undefined;
  const sla = requestType?.sla ?? dept.sla;
  return (
    <div className="flex items-center gap-3 flex-wrap py-3 px-4 bg-bg-subtle border border-border-default rounded-md text-sm">
      <span className="font-semibold text-text-primary shrink-0">
        📋 SLA for {requestType ? requestType.name : dept.name}
      </span>
      <div className="flex gap-2 flex-wrap">
        <span className="inline-flex items-center py-1 px-3 bg-status-in-progress-bg text-status-in-progress-text rounded-full text-xs font-medium">Response: {formatMs(sla.responseTimeMs)}</span>
        <span className="inline-flex items-center py-1 px-3 bg-priority-high-bg text-priority-high-text rounded-full text-xs font-medium">Resolution: {formatMs(sla.resolutionTimeMs)}</span>
      </div>
    </div>
  );
}

interface TicketPreviewProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  data: Partial<CreateTicketFormData>;
  isSubmitting: boolean;
}

function TicketPreview({ isOpen, onClose, onSubmit, data, isSubmitting }: TicketPreviewProps) {
  const dept = data.departmentId ? getDeptById(data.departmentId) : null;
  const requestTypeName =
    data.requestTypeId === OTHER_REQUEST_TYPE_ID
      ? data.customRequestTypeName
      : dept?.requestTypes.find((rt) => rt.id === data.requestTypeId)?.name;
  const priorityDot: Record<string, string> = {
    low: 'bg-priority-low',
    medium: 'bg-priority-medium',
    high: 'bg-priority-high',
    critical: 'bg-priority-critical',
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Preview Ticket"
      size="md"
      footer={
        <div className="flex justify-between gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            <ChevronLeft size={16} /> Back to Edit
          </Button>
          <Button type="button" loading={isSubmitting} onClick={onSubmit}>
            Submit Ticket
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Title</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{data.title || '—'}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Department</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{dept?.name || '—'}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Request Type</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{requestTypeName || '—'}</span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Priority</span>
          {data.requestTypeId === OTHER_REQUEST_TYPE_ID ? (
            <span className="text-sm text-text-secondary">Set by the {dept?.name ?? 'department'} head after you submit</span>
          ) : (
            <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">
              <span className={cn('w-2.5 h-2.5 rounded-full shrink-0', priorityDot[data.priority ?? 'medium'])} />
              {data.priority ? data.priority.charAt(0).toUpperCase() + data.priority.slice(1) : '—'}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Description</span>
          <span className="flex items-center gap-2 text-sm text-text-primary whitespace-pre-wrap [word-break:break-word]">{data.description || '—'}</span>
        </div>
        {(data.attachments?.length ?? 0) > 0 && (
          <div className="flex flex-col gap-1">
            <span className="text-xs font-semibold text-text-tertiary uppercase tracking-wider">Attachments</span>
            <div className="flex flex-col gap-2">
              {data.attachments!.map((f, i) => (
                <div key={i} className="flex items-center gap-2 py-2 px-3 bg-bg-subtle border border-border-default rounded-md text-xs">
                  {getFileIcon(f.type)}
                  <span className="flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap text-text-primary font-medium">{f.name}</span>
                  <span className="text-text-tertiary shrink-0">{formatBytes(f.size)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function CreateTicketPage() {
  const navigate = useNavigate();
  const addTicket = useTicketStore((s) => s.addTicket);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();
  const previewModal = useModal();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateTicketFormData>({
    resolver: zodResolver(createTicketSchema),
    defaultValues: {
      title: '',
      description: '',
      priority: 'medium',
      departmentId: '',
      requestTypeId: '',
      customRequestTypeName: '',
      attachments: [],
    },
  });

  const watchedValues = useWatch({ control });
  const selectedDeptId = watchedValues.departmentId ?? '';
  const selectedRequestTypeId = watchedValues.requestTypeId ?? '';
  const attachments = watchedValues.attachments ?? [];
  const requestTypeOptions = React.useMemo(() => getRequestTypeOptions(selectedDeptId), [selectedDeptId]);
  const prevDeptIdRef = React.useRef(selectedDeptId);

  React.useEffect(() => {
    if (prevDeptIdRef.current !== selectedDeptId) {
      prevDeptIdRef.current = selectedDeptId;
      setValue('requestTypeId', '');
      setValue('customRequestTypeName', '');
      setValue('priority', 'medium');
    }
  }, [selectedDeptId, setValue]);

  React.useEffect(() => {
    if (!selectedRequestTypeId || selectedRequestTypeId === OTHER_REQUEST_TYPE_ID) return;
    const dept = getDeptById(selectedDeptId);
    const requestType = dept?.requestTypes.find((rt) => rt.id === selectedRequestTypeId);
    if (requestType) {
      setValue('priority', requestType.priority);
    }
  }, [selectedRequestTypeId, selectedDeptId, setValue]);

  /** Up to 10 files of at most 10 MB each (the upload limits the API enforces). */
  function addFiles(incoming: File[]) {
    const tooBig = incoming.filter((f) => f.size > MAX_FILE_BYTES);
    if (tooBig.length) toast({ type: 'error', message: `${tooBig.map((f) => f.name).join(', ')} ${tooBig.length === 1 ? 'is' : 'are'} over 10 MB.` });
    const next = [...attachments, ...incoming.filter((f) => f.size <= MAX_FILE_BYTES)];
    if (next.length > MAX_FILES) toast({ type: 'error', message: `You can attach up to ${MAX_FILES} files.` });
    setValue('attachments', next.slice(0, MAX_FILES));
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    addFiles(Array.from(e.dataTransfer.files));
  }

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(e.target.files ?? []));
    e.target.value = '';
  }

  function removeFile(index: number) {
    setValue('attachments', attachments.filter((_, i) => i !== index));
  }

  function onSubmit(data: CreateTicketFormData) {
    if (!currentUser) return;
    const id = `t${Date.now().toString().slice(-6)}`;
    const now = new Date().toISOString();
    const dept = getDeptById(data.departmentId);
    const requestType =
      data.requestTypeId === OTHER_REQUEST_TYPE_ID
        ? { id: OTHER_REQUEST_TYPE_ID, name: (data.customRequestTypeName ?? '').trim() }
        : (() => {
            const preset = dept?.requestTypes.find((rt) => rt.id === data.requestTypeId);
            return preset ? { id: preset.id, name: preset.name } : null;
          })();
    const newTicket: Ticket = {
      id,
      title: data.title.trim(),
      description: data.description.trim(),
      status: 'open',
      // A custom request has no configured priority: it starts at medium and waits for the head.
      priority: data.requestTypeId === OTHER_REQUEST_TYPE_ID ? 'medium' : data.priority,
      priorityConfirmed: data.requestTypeId !== OTHER_REQUEST_TYPE_ID,
      departmentId: data.departmentId,
      requestType,
      assigneeId: null,
      requestorId: currentUser.id,
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
      closedAt: null,
      comments: [],
      attachments: (data.attachments ?? []).map((f, i) => ({
        id: `att-${id}-${i}`,
        name: f.name,
        type: f.type,
        sizeBytes: f.size,
        url: URL.createObjectURL(f),
      })),
      linkedTicketIds: [],
      transferHistory: [],
      tags: [],
    };
    addTicket(newTicket);
    // As the API does: the department hears about the new ticket.
    if (dept && dept.headId !== currentUser.id) {
      pushNotification({
        userId: dept.headId,
        type: 'new_ticket',
        title: 'New ticket in your department',
        message: `A new ticket "${newTicket.title}" has been submitted and requires attention.`,
        ticketId: id,
      });
    }
    toast({ type: 'success', message: 'Ticket created successfully.' });
    previewModal.close();
    navigate(`/tickets/${id}`);
  }

  return (
    <PageWrapper title="New Ticket" subtitle="Submit a new support ticket">
      <div className="flex justify-center py-8 px-4 min-h-full bg-bg-base">
        <div className="w-full max-w-180 bg-bg-elevated border border-border-default rounded-xl shadow-(--shadow-md) overflow-hidden">
          <div className="[@media(max-width:600px)]:pl-5 [@media(max-width:600px)]:pr-5 pt-8 pb-6 px-8">
            <h1 className="text-xl font-bold text-text-primary mb-1">Create New Ticket</h1>
            <p className="text-sm text-text-tertiary m-0">Fill in the details below to submit a support ticket</p>
          </div>
          <hr className="m-0 border-0 border-t border-t-border-default" />

          <form className="flex flex-col gap-6 p-8 [@media(max-width:600px)]:pl-5 [@media(max-width:600px)]:pr-5" noValidate>
            <Input
              label="Title *"
              placeholder="Brief summary of the issue"
              error={errors.title?.message}
              {...register('title')}
            />

            <div className="grid grid-cols-[1fr_1fr] gap-4 [@media(max-width:600px)]:grid-cols-[1fr]">
              <Controller
                name="departmentId"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Department *"
                    options={DEPT_OPTIONS}
                    placeholder="Select department…"
                    error={errors.departmentId?.message}
                    {...field}
                  />
                )}
              />
              <Controller
                name="requestTypeId"
                control={control}
                render={({ field }) => (
                  <Select
                    label="Request Type *"
                    options={requestTypeOptions}
                    placeholder={selectedDeptId ? 'Select request type…' : 'Select a department first'}
                    error={errors.requestTypeId?.message}
                    disabled={!selectedDeptId}
                    {...field}
                  />
                )}
              />
            </div>

            {selectedRequestTypeId === OTHER_REQUEST_TYPE_ID && (
              <Input
                label="Custom Request Type Name *"
                placeholder="e.g. Recover deleted files"
                error={errors.customRequestTypeName?.message}
                {...register('customRequestTypeName')}
              />
            )}

            {/* Priority comes from the request type, so it only appears once one is chosen. The
                requester never picks it: a custom "Other" request gets its priority from the
                department head after it arrives. */}
            {selectedDeptId && selectedRequestTypeId && (
              selectedRequestTypeId === OTHER_REQUEST_TYPE_ID ? (
                <div className="flex items-center flex-wrap gap-2 p-3 border border-dashed border-border-default rounded-md bg-bg-subtle">
                  <span className="text-sm font-medium text-text-primary">Priority</span>
                  <TicketPriorityBadge priority="medium" confirmed={false} />
                  <span className="text-xs text-text-secondary">
                    The {getDeptById(selectedDeptId)?.name ?? 'department'} head sets it after you submit
                  </span>
                </div>
              ) : (
                <div className="flex items-center flex-wrap gap-2 p-3 border border-dashed border-border-default rounded-md bg-bg-subtle">
                  <span className="text-sm font-medium text-text-primary">Priority</span>
                  <TicketPriorityBadge priority={watchedValues.priority ?? 'medium'} />
                  <span className="text-xs text-text-secondary">
                    Set by the “{requestTypeOptions.find((o) => o.value === selectedRequestTypeId)?.label}” request type
                  </span>
                </div>
              )
            )}

            {selectedDeptId && selectedRequestTypeId && <SLAInfoBanner deptId={selectedDeptId} requestTypeId={selectedRequestTypeId} />}

            <Textarea
              label="Description *"
              placeholder="Describe the issue in detail…"
              rows={5}
              error={errors.description?.message}
              {...register('description')}
            />

            <div className="flex flex-col gap-3">
              <label className="flex items-center gap-2 text-sm font-medium text-text-primary">
                <Paperclip size={14} /> Attachments <span className="font-normal text-text-tertiary">(optional)</span>
              </label>
              <div
                className="flex flex-col items-center justify-center min-h-30 py-6 px-4 border-2 border-dashed border-border-strong rounded-lg bg-bg-subtle cursor-pointer transition-colors duration-150 ease-ui gap-2 hover:border-primary hover:bg-primary-subtle hover:outline-none focus-visible:border-primary focus-visible:bg-primary-subtle focus-visible:outline-none"
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
              >
                <Upload size={24} className="text-text-tertiary" />
                <p className="text-sm font-medium text-text-primary m-0">Drag files here or click to browse</p>
                <p className="text-xs text-text-tertiary m-0">PDF, PNG, JPG, DOCX up to 10MB</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={handleFileInput}
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                />
              </div>
              <FileList files={attachments as File[]} onRemove={removeFile} />
            </div>

            <div className="flex gap-3 justify-end border-t border-t-border-default pt-4">
              <Button type="button" variant="secondary" onClick={() => navigate('/tickets')}>
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleSubmit((_data) => previewModal.open())}
              >
                <Eye size={16} /> Preview &amp; Submit
              </Button>
            </div>
          </form>
        </div>
      </div>

      <TicketPreview
        isOpen={previewModal.isOpen}
        onClose={previewModal.close}
        onSubmit={handleSubmit(onSubmit)}
        data={watchedValues}
        isSubmitting={isSubmitting}
      />
    </PageWrapper>
  );
}
