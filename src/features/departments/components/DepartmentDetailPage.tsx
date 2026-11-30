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

export function DepartmentDetailPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const tickets = useTicketStore((s) => s.tickets);

  const [activeTab, setActiveTab] = useState('overview');
  const [responseHours, setResponseHours] = useState('');
  const [resolutionHours, setResolutionHours] = useState('');
  const [webhook, setWebhook] = useState('');
  const [description, setDescription] = useState('');
  const [removeMemberId, setRemoveMemberId] = useState<string | null>(null);
  const [selectedAddUserId, setSelectedAddUserId] = useState('');

  const addMemberModal = useModal();
  const deleteModal = useModal();

  const dept = DEPARTMENTS.find((d) => d.id === id);

  if (!dept) {
    return (
      <PageWrapper title="Not Found">
        <EmptyState title="Department not found" description="This department does not exist." />
      </PageWrapper>
    );
  }

  const head = USERS.find((u) => u.id === dept.headId);
  const members = USERS.filter((u) => dept.memberIds.includes(u.id));
  const deptTickets = tickets.filter((t) => t.departmentId === dept.id);
  const addableUsers = USERS.filter(
    (u) => u.id !== dept.headId && !dept.memberIds.includes(u.id),
  );

  const isRoster = dept.routing === 'roster_based';
  const routingLabel = isRoster ? 'Roster-Based' : 'All-Notify';
  const routingVariant = isRoster ? ('purple' as const) : ('info' as const);

  function handleSaveSLA(): void {
    toast({ type: 'success', message: 'SLA configuration saved' });
  }

  function handleSaveDescription(): void {
    toast({ type: 'success', message: 'Description updated' });
  }

  function handleSaveWebhook(): void {
    toast({ type: 'success', message: 'Webhook URL saved' });
  }

  function handleAddMember(): void {
    addMemberModal.close();
    setSelectedAddUserId('');
    toast({ type: 'success', message: 'Member added to department' });
  }

  function handleRemoveMember(): void {
    setRemoveMemberId(null);
    toast({ type: 'success', message: 'Member removed' });
  }

  function handleDeleteDept(): void {
    deleteModal.close();
    toast({ type: 'success', message: 'Department deleted' });
    void navigate('/departments');
  }

  const ticketColumns: Column<TicketType>[] = [
    {
      key: 'id',
      header: 'ID',
      render: (t) => (
        <span className="font-mono text-xs text-text-tertiary">
          #{t.id.slice(0, 8)}
        </span>
      ),
      width: '110px',
    },
    {
      key: 'title',
      header: 'Title',
      render: (t) => (
        <span className="font-medium text-text-primary">
          {t.title}
        </span>
      ),
      sortable: true,
    },
    {
      key: 'status',
      header: 'Status',
      render: (t) => (
        <Badge variant={getStatusVariant(t.status)} size="sm">
          {t.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (t) => (
        <Badge variant={getPriorityVariant(t.priority)} size="sm">
          {t.priority}
        </Badge>
      ),
    },
    {
      key: 'created',
      header: 'Created',
      render: (t) => (
        <span className="text-sm text-text-secondary">
          {format(new Date(t.createdAt), 'MMM d, yyyy')}
        </span>
      ),
      sortable: true,
    },
  ];

  return (
    <PageWrapper title={dept.name} subtitle={dept.description}>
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
            <strong>{members.length + 1}</strong> members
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
                      onClick={() => setRemoveMemberId(member.id)}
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
            <Button onClick={handleAddMember} disabled={!selectedAddUserId}>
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

      {/* Remove member confirm */}
      <ConfirmDialog
        isOpen={!!removeMemberId}
        onClose={() => setRemoveMemberId(null)}
        onConfirm={handleRemoveMember}
        title="Remove Member"
        description="Are you sure you want to remove this member from the department?"
        confirmLabel="Remove"
        danger
      />

      {/* Delete department confirm */}
      <ConfirmDialog
        isOpen={deleteModal.isOpen}
        onClose={deleteModal.close}
        onConfirm={handleDeleteDept}
        title="Delete Department"
        description={`Are you sure you want to delete "${dept.name}"? This action cannot be undone.`}
        confirmLabel="Delete"
        danger
      />
    </PageWrapper>
  );
}
