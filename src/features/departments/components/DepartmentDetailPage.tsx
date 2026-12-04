import { useState } from 'react';
import type { ReactElement } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { UserPlus, Trash2, Save, Users, Ticket } from 'lucide-react';
import { PageWrapper } from '../../../components/layout/PageWrapper.js';
import { Tabs } from '../../../components/ui/index.js';
import { Button } from '../../../components/ui/index.js';
import { Badge } from '../../../components/ui/index.js';
import { Avatar } from '../../../components/ui/index.js';
import { Input } from '../../../components/ui/index.js';
import { Textarea } from '../../../components/ui/index.js';
import { Modal } from '../../../components/ui/index.js';
import { Select } from '../../../components/ui/index.js';
import { DataTable } from '../../../components/shared/DataTable.js';
import type { Column } from '../../../components/shared/DataTable.js';
import { ConfirmDialog } from '../../../components/shared/ConfirmDialog.js';
import { EmptyState } from '../../../components/shared/EmptyState.js';
import { DEPARTMENTS } from '../../../mocks/departments.js';
import { USERS } from '../../../mocks/users.js';
import { useTicketStore } from '../../../store/ticketStore.js';
import { useToast } from '../../../hooks/useToast.js';
import { useModal } from '../../../hooks/useModal.js';
import type { Ticket as TicketType } from '../../../types/index.js';
import { getStatusVariant, getPriorityVariant } from '../../../components/ui/index.js';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'members', label: 'Members' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'settings', label: 'Settings' },
];

function msToHours(ms: number): number {
  return ms / (1000 * 60 * 60);
}

const EMPTY_REQUEST_TYPE_FORM: RequestTypeFormState = {
  name: '',
  description: '',
  priority: 'medium',
  responseTimeHours: 1,
  resolutionTimeHours: 8,
};

const TAB_IDS = TABS.map((t) => t.id);
const DEFAULT_TAB = TAB_IDS[0];

interface ConfirmTarget {
  kind: 'member' | 'requestType';
  id: string;
}

export function DepartmentDetailPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const addToast = useUIStore((s) => s.addToast);
  const [searchParams, setSearchParams] = useSearchParams();

  const rawTab = searchParams.get('tab');
  const activeTab = rawTab && TAB_IDS.includes(rawTab) ? rawTab : DEFAULT_TAB;
  function setActiveTab(tab: string): void {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', tab);
      return next;
    });
  }

  const [dept, setDept] = useState<Department | null>(null);
  const [deptTickets, setDeptTickets] = useState<TicketType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [allUtilities, setAllUtilities] = useState<Utility[]>([]);
  const [allDepartments, setAllDepartments] = useState<Department[]>([]);

  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [selectedAddUserId, setSelectedAddUserId] = useState('');

  const [utilitiesTab, setUtilitiesTab] = useState({ selectedIds: [] as string[], saving: false });

  const [newRequestType, setNewRequestType] = useState({ form: EMPTY_REQUEST_TYPE_FORM, saving: false });

  const addMemberModal = useModal();
  const deleteModal = useModal();

  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<CreateDepartmentFormData>({
    resolver: zodResolver(createDepartmentSchema),
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      headId: '',
      routing: 'roster_based',
      responseTimeHours: 1,
      resolutionTimeHours: 8,
      teamsWebhook: '',
    },
  });

  const fetchDept = useCallback(async () => {
    if (!id) return;
    // Only show the full-page loader on the very first load — mutations (add/remove member,
    // save request types/utilities, etc.) refetch in the background without unmounting the page.
    setLoading((prev) => (dept ? prev : true));
    setError(null);
    try {
      const data = await departmentsApi.get(id);
      setDept(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load department';
      setError(message);
      addToast({ type: 'error', message });
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, addToast]);

  useEffect(() => {
    void fetchDept();
  }, [fetchDept]);

  useEffect(() => {
    void usersApi.list({ limit: 500 }).then((res) => setAllUsers(res.data));
  }, []);

  useEffect(() => {
    if (!id) return;
    void ticketsApi.list({ departmentIds: [id], limit: 50 }).then((res) => setDeptTickets(res.data));
  }, [id]);

  useEffect(() => {
    void utilitiesApi.list({ status: 'active' }).then((res) => setAllUtilities(res.data));
    void departmentsApi.list({ limit: 500 }).then((res) => setAllDepartments(res.data));
  }, []);

  useEffect(() => {
    setUtilitiesTab((s) => ({ ...s, selectedIds: dept?.utilityIds ?? [] }));
  }, [dept]);

  useEffect(() => {
    if (!dept) return;
    reset({
      name: dept.name,
      slug: dept.slug,
      description: dept.description ?? '',
      headId: dept.headId ?? '',
      routing: dept.routing,
      responseTimeHours: msToHours(dept.sla.responseTimeMs),
      resolutionTimeHours: msToHours(dept.sla.resolutionTimeMs),
      teamsWebhook: dept.teamsWebhook ?? '',
    });
  }, [dept, reset]);

  if (loading) {
    return (
      <PageWrapper title="Loading…">
        <EmptyState title="Loading department…" description="Please wait." />
      </PageWrapper>
    );
  }

  if (error || !dept) {
    return (
      <PageWrapper title="Not Found">
        <EmptyState
          title="Department not found"
          description={error ?? 'This department does not exist.'}
          action={<Button onClick={() => void navigate('/departments')}>Back to Departments</Button>}
        />
      </PageWrapper>
    );
  }

  const head = allUsers.find((u) => u.id === dept.headId);
  const members = allUsers.filter((u) => dept.memberIds.includes(u.id));
  const addableUsers = allUsers.filter(
    (u) => u.id !== dept.headId && !dept.memberIds.includes(u.id),
  );
  const deptHeadOptions = allUsers
    .filter((u) => u.role === 'dept_head' || u.role === 'root_admin')
    .map((u) => ({ value: u.id, label: u.name }));

  const isRoster = dept.routing === 'roster_based';
  const routingLabel = isRoster ? 'Roster-Based' : 'All-Notify';
  const routingVariant = isRoster ? ('purple' as const) : ('info' as const);

  async function handleSaveAll(data: CreateDepartmentFormData): Promise<void> {
    try {
      const updated = await departmentsApi.update(dept!.id, {
        name: data.name,
        slug: data.slug,
        description: data.description,
        headId: data.headId || undefined,
        routing: data.routing,
        sla: {
          responseTimeMs: data.responseTimeHours * 60 * 60 * 1000,
          resolutionTimeMs: data.resolutionTimeHours * 60 * 60 * 1000,
        },
        teamsWebhook: data.teamsWebhook || undefined,
      });
      setDept(updated);
      addToast({ type: 'success', message: 'Department updated' });
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update department' });
    }
  }

  async function handleAddMember(): Promise<void> {
    if (!dept || !selectedAddUserId) return;
    try {
      await departmentsApi.addMember(dept.id, selectedAddUserId);
      addMemberModal.close();
      setSelectedAddUserId('');
      addToast({ type: 'success', message: 'Member added to department' });
      void fetchDept();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to add member' });
    }
  }

  async function handleRemoveMember(memberId: string): Promise<void> {
    if (!dept) return;
    try {
      await departmentsApi.removeMember(dept.id, memberId);
      setConfirmTarget(null);
      addToast({ type: 'success', message: 'Member removed' });
      void fetchDept();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to remove member' });
    }
  }

  async function handleDeleteDept(): Promise<void> {
    if (!dept) return;
    try {
      await departmentsApi.remove(dept.id);
      deleteModal.close();
      addToast({ type: 'success', message: 'Department deleted' });
      void navigate('/departments');
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to delete department' });
    }
  }

  async function handleAddRequestType(): Promise<void> {
    if (!dept || !newRequestType.form.name.trim() || !newRequestType.form.description.trim()) return;
    setNewRequestType((s) => ({ ...s, saving: true }));
    try {
      await departmentsApi.createRequestType(dept.id, toPayload(newRequestType.form));
      setNewRequestType({ form: EMPTY_REQUEST_TYPE_FORM, saving: false });
      addToast({ type: 'success', message: 'Request type added' });
      await fetchDept();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to add request type' });
      setNewRequestType((s) => ({ ...s, saving: false }));
    }
  }

  async function handleSaveRequestType(requestTypeId: string, payload: CreateRequestTypePayload): Promise<void> {
    if (!dept) return;
    try {
      await departmentsApi.updateRequestType(dept.id, requestTypeId, payload);
      addToast({ type: 'success', message: 'Request type updated' });
      await fetchDept();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update request type' });
    }
  }

  async function handleRemoveRequestType(requestTypeId: string): Promise<void> {
    if (!dept) return;
    try {
      await departmentsApi.removeRequestType(dept.id, requestTypeId);
      setConfirmTarget(null);
      addToast({ type: 'success', message: 'Request type removed' });
      await fetchDept();
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to remove request type' });
    }
  }

  async function handleSaveUtilities(): Promise<void> {
    if (!dept) return;
    setUtilitiesTab((s) => ({ ...s, saving: true }));
    try {
      const updated = await departmentsApi.update(dept.id, { utilityIds: utilitiesTab.selectedIds });
      setDept(updated);
      addToast({ type: 'success', message: 'Utilities updated' });
    } catch (err) {
      addToast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update utilities' });
    } finally {
      setUtilitiesTab((s) => ({ ...s, saving: false }));
    }
  }

  const ticketColumns: Column<TicketType>[] = [
    {
      key: 'id',
      header: 'ID',
      render: (t: TicketType) => (
        <span className="font-mono text-xs text-text-tertiary">
          #{t.id.slice(0, 8)}
        </span>
      ),
      width: '110px',
    },
    {
      key: 'title',
      header: 'Title',
      render: (t: TicketType) => (
        <span className="font-medium text-text-primary">
          {t.title}
        </span>
      ),
      sortable: true,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t: TicketType) => (
        <Badge variant={getStatusVariant(t.status)} size="sm">
          {t.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t: TicketType) => (
        <Badge variant={getPriorityVariant(t.priority)} size="sm">
          {t.priority}
        </Badge>
      ),
    },
    {
      key: 'created',
      header: 'Created',
      render: (t: TicketType) => (
        <span className="text-sm text-text-secondary">
          {format(new Date(t.createdAt), 'MMM d, yyyy')}
        </span>
      ),
      sortable: true,
    },
  ];

  return (
    <PageWrapper title={dept.name} subtitle={dept.description ?? undefined}>
      {/* Info bar */}
      <div className="flex items-center flex-wrap gap-4 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm) mb-5">
        {head && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider mr-1">Head</span>
            <Avatar
              initials={head.avatarInitials}
              color={head.avatarColor}
              size="xs"
              name={head.name}
            />
            <span className="text-sm font-medium text-text-primary">{head.name}</span>
          </div>
        )}

        <span className="w-px h-5 bg-border-default shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-2">
          <Badge variant={routingVariant} size="sm">
            {routingLabel}
          </Badge>
        </div>

        <span className="w-px h-5 bg-border-default shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-sm font-medium text-text-secondary">
            <Ticket size={14} />
            <strong>{dept.activeTicketCount}</strong> active tickets
          </span>
        </div>

        <span className="w-px h-5 bg-border-default shrink-0" aria-hidden="true" />

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-sm font-medium text-text-secondary">
            <Users size={14} />
            <strong>{members.length + (head ? 1 : 0)}</strong> members
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6">
        <Tabs tabs={TABS} activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {/* ── Overview tab ─────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="flex flex-col gap-6">
          {/* SLA Configuration card */}
          <div className="bg-bg-elevated border border-border-default rounded-lg p-5">
            <h3 className="text-base font-semibold text-text-primary border-b border-b-border-default mb-4 pb-4">SLA Configuration</h3>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-3 items-end [@media(max-width:600px)]:grid-cols-[1fr]">
              <Input
                label="Response Time (hours)"
                type="number"
                step="0.5"
                placeholder={String(msToHours(dept.sla.responseTimeMs))}
                value={responseHours}
                onChange={(e) => setResponseHours(e.target.value)}
              />
              <Input
                label="Resolution Time (hours)"
                type="number"
                step="1"
                placeholder={String(msToHours(dept.sla.resolutionTimeMs))}
                value={resolutionHours}
                onChange={(e) => setResolutionHours(e.target.value)}
              />
              <div className="pb-px">
                <Button leftIcon={<Save size={14} />} onClick={handleSaveSLA} size="sm">
                  Save SLA
                </Button>
              </div>
            </div>
          </div>

          {/* Description card */}
          <div className="bg-bg-elevated border border-border-default rounded-lg p-5">
            <h3 className="text-base font-semibold text-text-primary border-b border-b-border-default mb-4 pb-4">Department Description</h3>
            <div className="flex flex-col gap-3">
              <Textarea
                label=""
                rows={3}
                placeholder={dept.description}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div>
                <Button
                  leftIcon={<Save size={14} />}
                  onClick={handleSaveDescription}
                  size="sm"
                  variant="secondary"
                >
                  Save Description
                </Button>
              </div>
            </div>
          </div>

          {/* Teams Webhook card */}
          <div className="bg-bg-elevated border border-border-default rounded-lg p-5">
            <h3 className="text-base font-semibold text-text-primary border-b border-b-border-default mb-4 pb-4">Teams Webhook</h3>
            <div className="grid grid-cols-[1fr_auto] gap-3 items-end [@media(max-width:600px)]:grid-cols-[1fr]">
              <Input
                label="Webhook URL"
                placeholder={dept.teamsWebhook}
                value={webhook}
                onChange={(e) => setWebhook(e.target.value)}
              />
              <div className="pb-px">
                <Button leftIcon={<Save size={14} />} onClick={handleSaveWebhook} size="sm">
                  Save
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Members tab ───────────────────────────── */}
      {activeTab === 'members' && (
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-text-primary m-0">
              Members
              <span className="text-text-tertiary font-normal ml-2">
                ({members.length})
              </span>
            </h3>
            <Button size="sm" leftIcon={<UserPlus size={14} />} onClick={addMemberModal.open}>
              Add Member
            </Button>
          </div>

          <div className="flex flex-col gap-3">
            {members.length === 0 ? (
              <EmptyState
                title="No members yet"
                description="Add members to this department to get started."
              />
            ) : (
              members.map((member) => (
                <div key={member.id} className="flex items-center gap-3 py-3 px-4 bg-bg-elevated border border-border-default rounded-md transition-[border-color,box-shadow] duration-150 ease-ui hover:border-border-strong hover:shadow-(--shadow-sm)">
                  <Avatar
                    initials={member.avatarInitials}
                    color={member.avatarColor}
                    size="md"
                    name={member.name}
                    online={member.isOnline}
                  />

                  <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                    <span className="text-sm font-semibold text-text-primary whitespace-nowrap overflow-hidden text-ellipsis">{member.name}</span>
                    <span className="text-xs text-text-tertiary">{member.email}</span>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="default" size="sm">
                        {member.role.replace('_', ' ')}
                      </Badge>
                      <span className="text-xs text-text-tertiary">
                        Joined {format(new Date(member.joinDate), 'MMM yyyy')}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant={member.status === 'active' ? 'success' : 'error'}
                      size="sm"
                      dot
                    >
                      {member.status}
                    </Badge>
                    <button
                      type="button"
                      className="bg-transparent border-0 cursor-pointer text-text-tertiary p-2 rounded-sm flex items-center justify-center transition-colors duration-150 ease-ui leading-[0] hover:text-error hover:bg-error-bg"
                      onClick={() => setConfirmTarget({ kind: 'member', id: member.id })}
                      aria-label={`Remove ${member.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ── Tickets tab ───────────────────────────── */}
      {activeTab === 'tickets' && (
        <div className="flex flex-col gap-6">
          <DataTable<TicketType>
            columns={ticketColumns}
            data={deptTickets}
            keyExtractor={(t) => t.id}
            onRowClick={(t) => void navigate(`/tickets/${t.id}`)}
            pageSize={10}
            emptyState={
              <EmptyState
                title="No tickets"
                description="No tickets have been submitted to this department yet."
              />
            }
          />
        </div>
      )}

      {/* ── Settings tab ──────────────────────────── */}
      {activeTab === 'settings' && (
        <div className="flex flex-col gap-6">
          {/* Webhook card */}
          <div className="bg-bg-elevated border border-border-default rounded-lg p-5">
            <h3 className="text-base font-semibold text-text-primary border-b border-b-border-default mb-4 pb-4">Teams Webhook</h3>
            <div className="grid grid-cols-[1fr_auto] gap-3 items-end [@media(max-width:600px)]:grid-cols-[1fr]">
              <Input
                label="Webhook URL"
                placeholder={dept.teamsWebhook}
                value={webhook}
                onChange={(e) => setWebhook(e.target.value)}
              />
              <div className="pb-px">
                <Button leftIcon={<Save size={14} />} onClick={handleSaveWebhook} size="sm">
                  Save
                </Button>
              </div>
            </div>
          </div>

          {/* Danger zone */}
          <div className="bg-bg-elevated border border-error-border rounded-lg p-5 flex items-start gap-4">
            <div className="flex-1">
              <h3 className="text-base font-semibold text-error mb-1">Danger Zone</h3>
              <p className="text-sm text-text-secondary m-0">
                Deleting this department is permanent and cannot be undone. All routing rules
                and SLA configurations will be lost.
              </p>
            </div>
            <Button variant="danger" leftIcon={<Trash2 size={14} />} onClick={deleteModal.open}>
              Delete Department
            </Button>
          </div>
        </div>
      )}

      {/* Add member modal */}
      <Modal
        isOpen={addMemberModal.isOpen}
        onClose={addMemberModal.close}
        title="Add Member"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={addMemberModal.close}>
              Cancel
            </Button>
            <Button onClick={() => void handleAddMember()} disabled={!selectedAddUserId}>
              Add Member
            </Button>
          </>
        }
      >
        <Select
          label="Select User"
          placeholder="Choose a user to add"
          value={selectedAddUserId}
          onChange={(e) => setSelectedAddUserId(e.target.value)}
          options={addableUsers.map((u) => ({ value: u.id, label: u.name }))}
        />
      </Modal>

      {/* Delete department confirm */}
      <ConfirmDialog
        isOpen={deleteModal.isOpen}
        onClose={deleteModal.close}
        onConfirm={() => void handleDeleteDept()}
        title="Delete Department"
        description={`Are you sure you want to delete "${dept.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        danger
      />

      {/* Remove member / request type confirm */}
      <ConfirmDialog
        isOpen={!!confirmTarget}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (confirmTarget?.kind === 'member') void handleRemoveMember(confirmTarget.id);
          if (confirmTarget?.kind === 'requestType') void handleRemoveRequestType(confirmTarget.id);
        }}
        title={confirmTarget?.kind === 'requestType' ? 'Remove Request Type' : 'Remove Member'}
        description={
          confirmTarget?.kind === 'requestType'
            ? 'Are you sure you want to remove this request type? Requesters will no longer be able to select it.'
            : 'Are you sure you want to remove this member from the department?'
        }
        confirmLabel="Remove"
        danger
      />
    </PageWrapper>
  );
}
