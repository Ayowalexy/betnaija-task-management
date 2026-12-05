import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { BellRing, Pencil, Plus, RotateCcw, Save, Search, Ticket, Trash2, UserPlus, Users } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Tabs, Button, Badge, Avatar, Input, Textarea, Modal, Select, Checkbox, getStatusVariant, getPriorityVariant } from '@/components/ui/index';
import { DataTable } from '@/components/shared/DataTable';
import type { Column } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { useToast } from '@/hooks/useToast';
import { useModal } from '@/hooks/useModal';
import { useDebounce } from '@/hooks/useDebounce';
import { departmentsApi } from '@/api/departments';
import type { CreateRequestTypePayload } from '@/api/departments';
import { usersApi } from '@/api/users';
import { ticketsApi } from '@/api/tickets';
import { utilitiesApi } from '@/api/utilities';
import { formatRole } from '@/lib/roles';
import type { Department, RequestType, RoutingType, Ticket as TicketType, TicketPriority, User, UserStatus, Utility } from '@/types/index';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'members', label: 'Members' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'requestTypes', label: 'Request Types' },
  { id: 'utilities', label: 'Utilities' },
  { id: 'settings', label: 'Settings' },
];
const TAB_IDS = TABS.map((t) => t.id);
const TICKET_PAGE_SIZE = 10;
const HOUR_MS = 60 * 60 * 1000;

const CARD = 'bg-bg-elevated border border-border-default rounded-lg p-5';
const CARD_TITLE = 'text-base font-semibold text-text-primary border-b border-b-border-default mb-4 pb-4';
const ICON_BTN =
  'bg-transparent border-0 cursor-pointer text-text-tertiary p-2 rounded-sm flex items-center justify-center transition-colors duration-150 ease-ui leading-[0]';

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
];

const ROUTING_OPTIONS = [
  { value: 'roster_based' as const, label: 'Roster-Based', description: 'Tickets are assigned in rotation to available team members.', Icon: RotateCcw },
  { value: 'all_notify' as const, label: 'All-Notify', description: 'All members are notified simultaneously for every ticket.', Icon: BellRing },
];

/** Members as returned by GET /departments/:id. */
interface DeptMember {
  id: string;
  name: string;
  email: string;
  role: User['role'];
  status: UserStatus;
  avatarInitials: string;
  avatarColor: string;
  joinDate: string;
  lastLogin: string | null;
}
type DepartmentDetail = Department & { members?: DeptMember[] };

function msToHours(ms: number): number {
  return ms / HOUR_MS;
}

interface RequestTypeForm {
  name: string;
  description: string;
  priority: TicketPriority;
  responseTimeHours: number;
  resolutionTimeHours: number;
}
const EMPTY_REQUEST_TYPE: RequestTypeForm = { name: '', description: '', priority: 'medium', responseTimeHours: 1, resolutionTimeHours: 8 };

function toPayload(f: RequestTypeForm): CreateRequestTypePayload {
  return {
    name: f.name.trim(),
    description: f.description.trim(),
    priority: f.priority,
    sla: { responseTimeMs: Math.round(f.responseTimeHours * HOUR_MS), resolutionTimeMs: Math.round(f.resolutionTimeHours * HOUR_MS) },
  };
}

function requestTypeError(f: RequestTypeForm): string | null {
  if (f.name.trim().length < 2) return 'Name must be at least 2 characters';
  if (!f.description.trim()) return 'Description is required';
  if (!(f.responseTimeHours >= 0.5)) return 'Response time must be at least 0.5 hours';
  if (!(f.resolutionTimeHours >= 1)) return 'Resolution time must be at least 1 hour';
  if (f.resolutionTimeHours < f.responseTimeHours) return 'Resolution time cannot be shorter than response time';
  return null;
}

function RequestTypeFields({ form, onChange }: { form: RequestTypeForm; onChange: (f: RequestTypeForm) => void }): ReactElement {
  return (
    <>
      <div className="grid grid-cols-[1fr_1fr] gap-3 [@media(max-width:600px)]:grid-cols-[1fr]">
        <Input label="Name" placeholder="e.g. VPN / Network Access" value={form.name} onChange={(e) => onChange({ ...form, name: e.target.value })} />
        <Select label="Priority" options={PRIORITY_OPTIONS} value={form.priority} onChange={(e) => onChange({ ...form, priority: e.target.value as TicketPriority })} />
      </div>
      <Textarea label="Description" rows={2} placeholder="What this request type covers" value={form.description} onChange={(e) => onChange({ ...form, description: e.target.value })} />
      <div className="grid grid-cols-[1fr_1fr] gap-3 [@media(max-width:600px)]:grid-cols-[1fr]">
        <Input label="Response Time (hours)" type="number" step="0.5" min="0.5" value={form.responseTimeHours} onChange={(e) => onChange({ ...form, responseTimeHours: Number(e.target.value) })} />
        <Input label="Resolution Time (hours)" type="number" step="1" min="1" value={form.resolutionTimeHours} onChange={(e) => onChange({ ...form, resolutionTimeHours: Number(e.target.value) })} />
      </div>
    </>
  );
}

function RequestTypeRow({ requestType, onSave, onRemove }: {
  requestType: RequestType;
  onSave: (id: string, payload: CreateRequestTypePayload) => Promise<boolean>;
  onRemove: (rt: RequestType) => void;
}): ReactElement {
  const initial = (): RequestTypeForm => ({
    name: requestType.name,
    description: requestType.description,
    priority: requestType.priority,
    responseTimeHours: msToHours(requestType.sla.responseTimeMs),
    resolutionTimeHours: msToHours(requestType.sla.resolutionTimeMs),
  });
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<RequestTypeForm>(initial);
  const [saving, setSaving] = useState(false);
  const error = requestTypeError(form);

  async function save() {
    if (error) return;
    setSaving(true);
    const ok = await onSave(requestType.id, toPayload(form));
    setSaving(false);
    if (ok) setEditing(false);
  }

  if (editing) {
    return (
      <div className="flex flex-col gap-3 py-4 px-4 bg-bg-elevated border border-primary rounded-md">
        <RequestTypeFields form={form} onChange={setForm} />
        {error && <p className="text-xs text-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => { setEditing(false); setForm(initial()); }} disabled={saving}>Cancel</Button>
          <Button size="sm" leftIcon={<Save size={14} />} loading={saving} disabled={!!error} onClick={() => void save()}>Save</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 py-3 px-4 bg-bg-elevated border border-border-default rounded-md transition-[border-color,box-shadow] duration-150 ease-ui hover:border-border-strong hover:shadow-(--shadow-sm)">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-sm font-semibold text-text-primary">{requestType.name}</span>
          <Badge variant={getPriorityVariant(requestType.priority)} size="sm">{requestType.priority}</Badge>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button type="button" className={cn(ICON_BTN, 'hover:text-text-primary hover:bg-bg-subtle')} onClick={() => setEditing(true)} aria-label={`Edit ${requestType.name}`}>
            <Pencil size={15} />
          </button>
          <button type="button" className={cn(ICON_BTN, 'hover:text-error hover:bg-error-bg')} onClick={() => onRemove(requestType)} aria-label={`Remove ${requestType.name}`}>
            <Trash2 size={15} />
          </button>
        </div>
      </div>
      {requestType.description && <p className="text-sm text-text-secondary m-0">{requestType.description}</p>}
      <div className="flex gap-4 text-xs text-text-tertiary">
        <span>Response <strong className="text-text-primary">{msToHours(requestType.sla.responseTimeMs)}h</strong></span>
        <span>Resolution <strong className="text-text-primary">{msToHours(requestType.sla.resolutionTimeMs)}h</strong></span>
      </div>
    </div>
  );
}

/** Picks a user to add, searching on the server (the user list can be long). */
function AddMemberModal({ isOpen, onClose, dept, onAdd }: {
  isOpen: boolean;
  onClose: () => void;
  dept: DepartmentDetail;
  onAdd: (user: User) => Promise<void>;
}): ReactElement {
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search.trim(), 300);
  const [results, setResults] = useState<User[] | null>(null);
  const [selected, setSelected] = useState<User | null>(null);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setResults(null);
    usersApi
      .list({ search: debounced || undefined, status: 'active', limit: 20 })
      .then((res) => {
        if (cancelled) return;
        // Organisation-wide roles can't join a department; existing members are already here.
        setResults(res.data.filter((u) => u.role !== 'root_admin' && u.role !== 'analyst' && !dept.memberIds.includes(u.id)));
      })
      .catch(() => { if (!cancelled) setResults([]); });
    return () => { cancelled = true; };
  }, [isOpen, debounced, dept.memberIds]);

  function close() {
    setSearch('');
    setSelected(null);
    onClose();
  }

  async function add() {
    if (!selected) return;
    setAdding(true);
    await onAdd(selected);
    setAdding(false);
    close();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      title="Add Member"
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={adding}>Cancel</Button>
          <Button onClick={() => void add()} disabled={!selected} loading={adding}>Add Member</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <Input placeholder="Search by name or email…" leftIcon={<Search size={15} />} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search users" autoFocus />
        <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {!results ? (
            <p className="py-3 text-sm text-text-tertiary">Searching…</p>
          ) : results.length === 0 ? (
            <p className="py-3 text-sm text-text-tertiary">No matching people outside this department.</p>
          ) : (
            results.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => setSelected(u)}
                className={cn(
                  'flex items-center gap-3 rounded-md border border-transparent px-3 py-2 text-left cursor-pointer transition-colors duration-150 ease-ui hover:bg-bg-subtle',
                  selected?.id === u.id && 'border-primary bg-primary-subtle hover:bg-primary-subtle',
                )}
              >
                <Avatar initials={u.avatarInitials} color={u.avatarColor} size="sm" name={u.name} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm font-medium text-text-primary">{u.name}</span>
                  <span className="truncate text-xs text-text-tertiary">{u.email}</span>
                </span>
                <span className="shrink-0 text-xs text-text-tertiary">{u.departmentName ? `In ${u.departmentName}` : 'No department'}</span>
              </button>
            ))
          )}
        </div>
        {selected?.departmentId && (
          <p className="rounded-md bg-warning-bg px-3 py-2 text-xs text-warning-text">
            {selected.name} will move out of {selected.departmentName ?? 'their current department'}.
          </p>
        )}
      </div>
    </Modal>
  );
}

type ConfirmTarget = { kind: 'member'; member: DeptMember } | { kind: 'requestType'; requestType: RequestType };

export function DepartmentDetailPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab = rawTab && TAB_IDS.includes(rawTab) ? rawTab : 'overview';
  const ticketPage = Math.max(1, Number(searchParams.get('page')) || 1);

  function setParams(patch: { tab?: string; page?: number }): void {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (patch.tab !== undefined) {
        next.set('tab', patch.tab);
        next.delete('page');
      }
      if (patch.page !== undefined) {
        if (patch.page > 1) next.set('page', String(patch.page));
        else next.delete('page');
      }
      return next;
    });
  }

  const [dept, setDept] = useState<DepartmentDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Overview forms (SLA, description, webhook)
  const [responseHours, setResponseHours] = useState('');
  const [resolutionHours, setResolutionHours] = useState('');
  const [description, setDescription] = useState('');
  const [webhook, setWebhook] = useState('');
  // Settings form
  const [settingsForm, setSettingsForm] = useState({ name: '', slug: '', headId: '', routing: 'roster_based' as RoutingType });
  const [heads, setHeads] = useState<User[]>([]);
  const [saving, setSaving] = useState<string | null>(null);

  const [tickets, setTickets] = useState<{ rows: TicketType[]; total: number } | null>(null);
  const [utilities, setUtilities] = useState<Utility[] | null>(null);
  const [allDepartments, setAllDepartments] = useState<Department[]>([]);
  const [selectedUtilityIds, setSelectedUtilityIds] = useState<string[]>([]);
  const [newRequestType, setNewRequestType] = useState<RequestTypeForm>(EMPTY_REQUEST_TYPE);

  const [confirm, setConfirm] = useState<ConfirmTarget | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const addMemberModal = useModal();
  const deleteModal = useModal();

  function applyDept(d: DepartmentDetail) {
    setDept(d);
    setResponseHours(String(msToHours(d.sla.responseTimeMs)));
    setResolutionHours(String(msToHours(d.sla.resolutionTimeMs)));
    setDescription(d.description ?? '');
    setWebhook(d.teamsWebhook ?? '');
    setSettingsForm({ name: d.name, slug: d.slug, headId: d.headId ?? '', routing: d.routing });
    setSelectedUtilityIds(d.utilityIds ?? []);
  }

  const fetchDept = useCallback(async () => {
    if (!id) return;
    try {
      applyDept((await departmentsApi.get(id)) as DepartmentDetail);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load department');
    }
  }, [id]);

  useEffect(() => {
    void fetchDept();
  }, [fetchDept]);

  useEffect(() => {
    usersApi.list({ role: 'dept_head', status: 'active', limit: 100 }).then((res) => setHeads(res.data)).catch(() => {});
    utilitiesApi.list().then((res) => setUtilities(res.data)).catch(() => setUtilities([]));
    departmentsApi.list().then((res) => setAllDepartments(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!id || activeTab !== 'tickets') return;
    let cancelled = false;
    setTickets(null);
    ticketsApi
      .list({ departmentIds: [id], page: ticketPage, limit: TICKET_PAGE_SIZE, sortBy: 'createdAt', sortOrder: 'desc' })
      .then((res) => { if (!cancelled) setTickets({ rows: res.data, total: res.total }); })
      .catch((err) => {
        if (cancelled) return;
        setTickets({ rows: [], total: 0 });
        toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to load tickets' });
      });
    return () => { cancelled = true; };
  }, [id, activeTab, ticketPage, toast]);

  if (loadError) {
    return (
      <PageWrapper title="Not Found">
        <EmptyState
          title="Department not found"
          description={loadError ?? 'This department does not exist.'}
          action={<Button onClick={() => void navigate('/departments')}>Back to Departments</Button>}
        />
      </PageWrapper>
    );
  }

  if (!dept) {
    return (
      <PageWrapper title="Loading…">
        <EmptyState title="Loading department…" description="Please wait." />
      </PageWrapper>
    );
  }

  const d = dept;
  const members = d.members ?? [];
  const head = members.find((m) => m.id === d.headId);
  const isRoster = d.routing === 'roster_based';

  async function update(section: string, payload: Parameters<typeof departmentsApi.update>[1], message: string): Promise<boolean> {
    setSaving(section);
    try {
      applyDept((await departmentsApi.update(d.id, payload)) as DepartmentDetail);
      toast({ type: 'success', message });
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update department' });
      return false;
    } finally {
      setSaving(null);
    }
  }

  const slaResponse = Number(responseHours);
  const slaResolution = Number(resolutionHours);
  const slaError =
    !(slaResponse >= 0.5) ? 'Response time must be at least 0.5 hours'
    : !(slaResolution >= 1) ? 'Resolution time must be at least 1 hour'
    : slaResolution < slaResponse ? 'Resolution time cannot be shorter than response time'
    : null;
  const slaDirty = slaResponse !== msToHours(d.sla.responseTimeMs) || slaResolution !== msToHours(d.sla.resolutionTimeMs);
  const webhookError = webhook.trim() && !/^https:\/\/\S+$/.test(webhook.trim()) ? 'Enter a valid https:// URL' : null;
  const slugError = !/^[a-z0-9-]{2,}$/.test(settingsForm.slug) ? 'Only lowercase letters, numbers, and hyphens (2+ characters)' : null;
  const nameError = settingsForm.name.trim().length < 2 ? 'Name must be at least 2 characters' : null;
  const settingsDirty =
    settingsForm.name.trim() !== d.name || settingsForm.slug !== d.slug || settingsForm.headId !== (d.headId ?? '') || settingsForm.routing !== d.routing;
  const utilitiesDirty = [...selectedUtilityIds].sort().join() !== [...(d.utilityIds ?? [])].sort().join();

  const headOptions = [
    { value: '', label: 'No head' },
    ...heads.map((u) => ({ value: u.id, label: u.departmentId && u.departmentId !== d.id ? `${u.name} (${u.departmentName ?? 'other department'})` : u.name })),
    // Keep the current head selectable even if they're not in the list above.
    ...(head && !heads.some((u) => u.id === head.id) ? [{ value: head.id, label: head.name }] : []),
  ];

  async function addMember(user: User): Promise<void> {
    try {
      await departmentsApi.addMember(d.id, user.id);
      toast({ type: 'success', message: `${user.name} added to ${d.name}` });
      await fetchDept();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to add member' });
    }
  }

  async function runConfirmed(): Promise<void> {
    if (!confirm) return;
    setConfirmBusy(true);
    try {
      if (confirm.kind === 'member') {
        await departmentsApi.removeMember(d.id, confirm.member.id);
        toast({ type: 'success', message: `${confirm.member.name} removed from ${d.name}` });
      } else {
        await departmentsApi.removeRequestType(d.id, confirm.requestType.id);
        toast({ type: 'success', message: 'Request type removed' });
      }
      setConfirm(null);
      await fetchDept();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Something went wrong' });
    } finally {
      setConfirmBusy(false);
    }
  }

  async function addRequestType(): Promise<void> {
    if (requestTypeError(newRequestType)) return;
    setSaving('requestType');
    try {
      await departmentsApi.createRequestType(d.id, toPayload(newRequestType));
      setNewRequestType(EMPTY_REQUEST_TYPE);
      toast({ type: 'success', message: 'Request type added' });
      await fetchDept();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to add request type' });
    } finally {
      setSaving(null);
    }
  }

  async function saveRequestType(requestTypeId: string, payload: CreateRequestTypePayload): Promise<boolean> {
    try {
      await departmentsApi.updateRequestType(d.id, requestTypeId, payload);
      toast({ type: 'success', message: 'Request type updated' });
      await fetchDept();
      return true;
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update request type' });
      return false;
    }
  }

  async function deleteDepartment(): Promise<void> {
    setSaving('delete');
    try {
      await departmentsApi.remove(d.id);
      deleteModal.close();
      toast({ type: 'success', message: 'Department deleted' });
      void navigate('/departments');
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to delete department' });
    } finally {
      setSaving(null);
    }
  }

  const ticketColumns: Column<TicketType>[] = [
    { key: 'id', header: 'ID', width: '110px', render: (t) => <span className="font-mono text-xs text-text-tertiary">#{t.id.slice(0, 8)}</span> },
    { key: 'title', header: 'Title', render: (t) => <span className="font-medium text-text-primary">{t.title}</span> },
    { key: 'status', header: 'Status', render: (t) => <Badge variant={getStatusVariant(t.status)} size="sm">{t.status.replace('_', ' ')}</Badge> },
    { key: 'priority', header: 'Priority', render: (t) => <Badge variant={getPriorityVariant(t.priority)} size="sm">{t.priority}</Badge> },
    { key: 'assignee', header: 'Assignee', render: (t) => <span className="text-sm text-text-secondary">{t.assigneeName ?? 'Unassigned'}</span> },
    { key: 'created', header: 'Created', render: (t) => <span className="text-sm text-text-secondary">{format(new Date(t.createdAt), 'MMM d, yyyy')}</span> },
  ];

  const requestTypes = d.requestTypes ?? [];
  const newRequestTypeError = requestTypeError(newRequestType);

  return (
    <PageWrapper title={d.name} subtitle={d.description ?? undefined}>
      {/* Info bar */}
      <div className="flex items-center flex-wrap gap-4 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm) mb-5">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider mr-1">Head</span>
          {head ? (
            <>
              <Avatar initials={head.avatarInitials} color={head.avatarColor} size="xs" name={head.name} />
              <span className="text-sm font-medium text-text-primary">{head.name}</span>
            </>
          ) : (
            <span className="text-sm text-text-tertiary">{d.headName ?? 'Not set'}</span>
          )}
        </div>
        <span className="w-px h-5 bg-border-default shrink-0" aria-hidden="true" />
        <Badge variant={isRoster ? 'purple' : 'info'} size="sm">{isRoster ? 'Roster-Based' : 'All-Notify'}</Badge>
        <span className="w-px h-5 bg-border-default shrink-0" aria-hidden="true" />
        <span className="inline-flex items-center gap-1 text-sm font-medium text-text-secondary">
          <Ticket size={14} />
          <strong>{d.activeTicketCount}</strong> active tickets
        </span>
        <span className="w-px h-5 bg-border-default shrink-0" aria-hidden="true" />
        <span className="inline-flex items-center gap-1 text-sm font-medium text-text-secondary">
          <Users size={14} />
          <strong>{d.memberIds.length}</strong> members
        </span>
      </div>

      <div className="mb-6">
        <Tabs tabs={TABS} activeTab={activeTab} onChange={(tab) => setParams({ tab })} />
      </div>

      {/* ── Overview ─────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="flex flex-col gap-6">
          <div className={CARD}>
            <h3 className={CARD_TITLE}>SLA Configuration</h3>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-3 items-end [@media(max-width:600px)]:grid-cols-[1fr]">
              <Input label="Response Time (hours)" type="number" step="0.5" min="0.5" value={responseHours} onChange={(e) => setResponseHours(e.target.value)} />
              <Input label="Resolution Time (hours)" type="number" step="1" min="1" value={resolutionHours} onChange={(e) => setResolutionHours(e.target.value)} />
              <div className="pb-px">
                <Button
                  leftIcon={<Save size={14} />}
                  size="sm"
                  loading={saving === 'sla'}
                  disabled={!slaDirty || !!slaError}
                  onClick={() => void update('sla', { sla: { responseTimeMs: Math.round(slaResponse * HOUR_MS), resolutionTimeMs: Math.round(slaResolution * HOUR_MS) } }, 'SLA configuration saved')}
                >
                  Save SLA
                </Button>
              </div>
            </div>
            {slaDirty && slaError && <p className="mt-2 text-xs text-error">{slaError}</p>}
          </div>

          <div className={CARD}>
            <h3 className={CARD_TITLE}>Department Description</h3>
            <div className="flex flex-col gap-3">
              <Textarea rows={3} placeholder="What this department handles" value={description} onChange={(e) => setDescription(e.target.value)} aria-label="Description" />
              <div>
                <Button
                  leftIcon={<Save size={14} />}
                  size="sm"
                  variant="secondary"
                  loading={saving === 'description'}
                  disabled={description.trim() === (d.description ?? '')}
                  onClick={() => void update('description', { description: description.trim() }, 'Description updated')}
                >
                  Save Description
                </Button>
              </div>
            </div>
          </div>

          <div className={CARD}>
            <h3 className={CARD_TITLE}>Teams Webhook</h3>
            <div className="grid grid-cols-[1fr_auto] gap-3 items-end [@media(max-width:600px)]:grid-cols-[1fr]">
              <Input
                label="Webhook URL"
                placeholder="https://…webhook.office.com/…"
                value={webhook}
                onChange={(e) => setWebhook(e.target.value)}
                error={webhookError ?? undefined}
              />
              <div className={cn('pb-px', webhookError && 'pb-6')}>
                <Button
                  leftIcon={<Save size={14} />}
                  size="sm"
                  loading={saving === 'webhook'}
                  disabled={!!webhookError || webhook.trim() === (d.teamsWebhook ?? '')}
                  onClick={() => void update('webhook', { teamsWebhook: webhook.trim() }, webhook.trim() ? 'Webhook URL saved' : 'Webhook removed')}
                >
                  Save
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Members ───────────────────────────── */}
      {activeTab === 'members' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-text-primary m-0">
              Members
              <span className="text-text-tertiary font-normal ml-2">({members.length})</span>
            </h3>
            <Button size="sm" leftIcon={<UserPlus size={14} />} onClick={addMemberModal.open}>Add Member</Button>
          </div>

          <div className="flex flex-col gap-3">
            {members.length === 0 ? (
              <EmptyState title="No members yet" description="Add members to this department to get started." />
            ) : (
              members.map((member) => (
                <div key={member.id} className="flex items-center gap-3 py-3 px-4 bg-bg-elevated border border-border-default rounded-md transition-[border-color,box-shadow] duration-150 ease-ui hover:border-border-strong hover:shadow-(--shadow-sm)">
                  <Avatar initials={member.avatarInitials} color={member.avatarColor} size="md" name={member.name} />
                  <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                    <span className="text-sm font-semibold text-text-primary whitespace-nowrap overflow-hidden text-ellipsis">{member.name}</span>
                    <span className="text-xs text-text-tertiary">{member.email}</span>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="default" size="sm">{formatRole(member.role)}</Badge>
                      {member.id === d.headId && <Badge variant="purple" size="sm">Head</Badge>}
                      <span className="text-xs text-text-tertiary">Joined {format(new Date(member.joinDate), 'MMM yyyy')}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={member.status === 'active' ? 'success' : 'warning'} size="sm" dot>
                      {member.status === 'suspended' ? 'disabled' : member.status}
                    </Badge>
                    {member.id !== d.headId && (
                      <button
                        type="button"
                        className={cn(ICON_BTN, 'hover:text-error hover:bg-error-bg')}
                        onClick={() => setConfirm({ kind: 'member', member })}
                        aria-label={`Remove ${member.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ── Tickets ───────────────────────────── */}
      {activeTab === 'tickets' && (
        <DataTable<TicketType>
          columns={ticketColumns}
          data={tickets?.rows ?? []}
          keyExtractor={(t) => t.id}
          loading={!tickets}
          onRowClick={(t) => void navigate(`/tickets/${t.id}`)}
          serverPagination={{ page: ticketPage, pageSize: TICKET_PAGE_SIZE, totalItems: tickets?.total ?? 0, onPageChange: (page) => setParams({ page }) }}
          emptyState={
            tickets
              ? <EmptyState title="No tickets" description="No tickets have been submitted to this department yet." />
              : <EmptyState title="Loading tickets…" description="Please wait." />
          }
        />
      )}

      {/* ── Request types ─────────────────────── */}
      {activeTab === 'requestTypes' && (
        <div className="flex flex-col gap-6">
          <div className={CARD}>
            <h3 className={CARD_TITLE}>Add Request Type</h3>
            <div className="flex flex-col gap-3">
              <RequestTypeFields form={newRequestType} onChange={setNewRequestType} />
              <div className="flex items-center justify-end gap-3">
                {newRequestType !== EMPTY_REQUEST_TYPE && newRequestTypeError && <span className="mr-auto text-xs text-error">{newRequestTypeError}</span>}
                <Button leftIcon={<Plus size={14} />} loading={saving === 'requestType'} disabled={!!newRequestTypeError} onClick={() => void addRequestType()}>
                  Add Request Type
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <h3 className="text-base font-semibold text-text-primary m-0">
              Request Types
              <span className="text-text-tertiary font-normal ml-2">({requestTypes.length})</span>
            </h3>
            {requestTypes.length === 0 ? (
              <EmptyState title="No request types yet" description="Add request types so requesters can pick one when filing a ticket for this department." />
            ) : (
              requestTypes.map((rt) => (
                <RequestTypeRow key={`${rt.id}-${rt.name}-${rt.sla.responseTimeMs}-${rt.sla.resolutionTimeMs}-${rt.priority}`} requestType={rt} onSave={saveRequestType} onRemove={(r) => setConfirm({ kind: 'requestType', requestType: r })} />
              ))
            )}
          </div>
        </div>
      )}

      {/* ── Utilities ─────────────────────────── */}
      {activeTab === 'utilities' && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-text-primary m-0">
              Utilities
              <span className="text-text-tertiary font-normal ml-2">({selectedUtilityIds.length} attached)</span>
            </h3>
            <Button
              size="sm"
              leftIcon={<Save size={14} />}
              loading={saving === 'utilities'}
              disabled={!utilitiesDirty}
              onClick={() => void update('utilities', { utilityIds: selectedUtilityIds }, 'Utilities updated')}
            >
              Save Changes
            </Button>
          </div>
          <p className="text-sm text-text-secondary m-0">This department approves requests for the utilities ticked here. A utility belongs to one department at a time.</p>

          {!utilities ? (
            <EmptyState title="Loading utilities…" description="Please wait." />
          ) : utilities.length === 0 ? (
            <EmptyState title="No utilities available" description="Create utilities from the Utilities page to attach them to this department." />
          ) : (
            <div className={cn(CARD, 'flex flex-col gap-3')}>
              {utilities.map((utility) => {
                const otherDeptId = utility.departmentIds.find((did) => did !== d.id);
                const otherDeptName = otherDeptId ? allDepartments.find((x) => x.id === otherDeptId)?.name : undefined;
                const desc = otherDeptId
                  ? `Already assigned to ${otherDeptName ?? 'another department'}`
                  : `${utility.options.length} option${utility.options.length === 1 ? '' : 's'} · ${utility.calendar.enabled ? 'Calendar synced' : 'No calendar integration'}${utility.status === 'inactive' ? ' · Inactive' : ''}`;
                return (
                  <Checkbox
                    key={utility.id}
                    label={utility.name}
                    description={desc}
                    checked={selectedUtilityIds.includes(utility.id)}
                    disabled={!!otherDeptId}
                    onChange={(e) =>
                      setSelectedUtilityIds((ids) => (e.target.checked ? [...ids, utility.id] : ids.filter((x) => x !== utility.id)))
                    }
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Settings ──────────────────────────── */}
      {activeTab === 'settings' && (
        <div className="flex flex-col gap-6">
          <div className={CARD}>
            <h3 className={CARD_TITLE}>Department Settings</h3>
            <form
              className="flex flex-col gap-4"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (nameError || slugError || !settingsDirty) return;
                void update(
                  'settings',
                  { name: settingsForm.name.trim(), slug: settingsForm.slug, headId: settingsForm.headId || null, routing: settingsForm.routing } as Parameters<typeof departmentsApi.update>[1],
                  'Department updated',
                );
              }}
            >
              <div className="grid grid-cols-[1fr_1fr] gap-3 [@media(max-width:600px)]:grid-cols-[1fr]">
                <Input label="Department Name" value={settingsForm.name} error={nameError ?? undefined} onChange={(e) => setSettingsForm((f) => ({ ...f, name: e.target.value }))} />
                <Input label="Slug" value={settingsForm.slug} error={slugError ?? undefined} onChange={(e) => setSettingsForm((f) => ({ ...f, slug: e.target.value.toLowerCase() }))} />
              </div>

              <Select
                label="Department Head"
                options={headOptions}
                value={settingsForm.headId}
                onChange={(e) => setSettingsForm((f) => ({ ...f, headId: e.target.value }))}
              />
              <p className="-mt-2 text-xs text-text-tertiary">Only people with the Department Head role are listed. Choosing someone from another department moves them here.</p>

              <div>
                <p className="text-sm font-medium text-text-primary mb-2">Routing Type</p>
                <div className="grid grid-cols-[1fr_1fr] gap-3 [@media(max-width:480px)]:grid-cols-[1fr]" role="radiogroup" aria-label="Routing type">
                  {ROUTING_OPTIONS.map(({ value, label, description: hint, Icon }) => {
                    const isSelected = settingsForm.routing === value;
                    return (
                      <label
                        key={value}
                        className={cn('flex flex-col gap-2 p-4 border-2 border-border-default rounded-md cursor-pointer transition-colors duration-150 ease-ui relative select-none hover:border-border-strong hover:bg-bg-subtle', isSelected && 'border-primary bg-primary-subtle')}
                      >
                        <input type="radio" className="sr-only" name="routing" value={value} checked={isSelected} onChange={() => setSettingsForm((f) => ({ ...f, routing: value }))} />
                        <span className={cn('absolute right-3 top-3 flex size-4.5 items-center justify-center rounded-full border-2 border-border-strong bg-transparent transition-colors duration-150 ease-ui', isSelected && 'border-primary bg-primary')} aria-hidden="true">
                          <span className={cn('size-1.5 rounded-full bg-white opacity-0 transition-opacity duration-150 ease-ui', isSelected && 'opacity-100')} />
                        </span>
                        <span className={cn('flex size-9 items-center justify-center rounded-sm bg-bg-muted text-text-secondary transition-colors duration-150 ease-ui', isSelected && 'bg-primary text-white')}>
                          <Icon size={18} />
                        </span>
                        <span className="text-sm font-semibold text-text-primary leading-tight">{label}</span>
                        <span className={cn('text-xs leading-normal text-text-tertiary', isSelected && 'text-text-secondary')}>{hint}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" leftIcon={<Save size={14} />} loading={saving === 'settings'} disabled={!settingsDirty || !!nameError || !!slugError}>
                  Save Changes
                </Button>
              </div>
            </form>
          </div>

          <div className="bg-bg-elevated border border-error-border rounded-lg p-5 flex items-start gap-4">
            <div className="flex-1">
              <h3 className="text-base font-semibold text-error mb-1">Danger Zone</h3>
              <p className="text-sm text-text-secondary m-0">
                Deleting this department is permanent and cannot be undone. All routing rules and SLA configurations will be lost.
                {d.activeTicketCount > 0 && ` It still has ${d.activeTicketCount} active ticket${d.activeTicketCount === 1 ? '' : 's'} — resolve or transfer them first.`}
              </p>
            </div>
            <Button variant="danger" leftIcon={<Trash2 size={14} />} onClick={deleteModal.open} disabled={d.activeTicketCount > 0}>
              Delete Department
            </Button>
          </div>
        </div>
      )}

      <AddMemberModal isOpen={addMemberModal.isOpen} onClose={addMemberModal.close} dept={d} onAdd={addMember} />

      <ConfirmDialog
        isOpen={deleteModal.isOpen}
        onClose={deleteModal.close}
        onConfirm={() => void deleteDepartment()}
        loading={saving === 'delete'}
        title="Delete Department"
        description={`Are you sure you want to delete "${d.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        danger
      />

      <ConfirmDialog
        isOpen={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={() => void runConfirmed()}
        loading={confirmBusy}
        title={confirm?.kind === 'requestType' ? 'Remove Request Type' : 'Remove Member'}
        description={
          confirm?.kind === 'requestType'
            ? `Remove "${confirm.requestType.name}"? Requesters will no longer be able to select it. Existing tickets keep it.`
            : `Remove ${confirm?.kind === 'member' ? confirm.member.name : 'this member'} from ${d.name}? They'll have no department until they're added to one.`
        }
        confirmLabel="Remove"
        danger
      />
    </PageWrapper>
  );
}
