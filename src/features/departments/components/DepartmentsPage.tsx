import { useState, useEffect, useCallback } from 'react';
import type { ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Building2, Ticket, Users } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/index';
import { EmptyState } from '@/components/shared/EmptyState';
import { useModal } from '@/hooks/useModal';
import { useToast } from '@/hooks/useToast';
import { departmentsApi } from '@/api/departments';
import type { Department } from '@/types/index';
import { DepartmentCard } from './DepartmentCard.js';
import { CreateDepartmentModal } from './CreateDepartmentModal.js';

export function DepartmentsPage(): ReactElement {
  const navigate = useNavigate();
  const { isOpen, open, close } = useModal();
  const { toast } = useToast();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchDepartments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await departmentsApi.list({ limit: 100 });
      setDepartments(result.data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load departments';
      setError(message);
      toast({ type: 'error', message });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void fetchDepartments();
  }, [fetchDepartments]);

  function handleCreateSuccess(): void {
    close();
    void fetchDepartments();
  }

  function handleCardClick(id: string): void {
    void navigate(`/departments/${id}`);
  }

  const totalDepts = departments.length;
  const totalActiveTickets = departments.reduce((sum, d) => sum + (d.activeTicketCount ?? 0), 0);
  // The head is already included in memberIds (the backend adds them as a member on assignment).
  const totalMembers = departments.reduce((sum, d) => sum + d.memberIds.length, 0);

  const actions = (
    <Button leftIcon={<Plus size={16} />} onClick={open}>
      Create Department
    </Button>
  );

  return (
    <PageWrapper
      title="Departments"
      subtitle="Manage departments, routing rules, and SLA configurations"
      actions={actions}
    >
      <div className="flex flex-col gap-6">
        {/* Summary stat cards */}
        <div className="grid grid-cols-3 gap-4 [@media(max-width:640px)]:grid-cols-[1fr]">
          <div className="flex items-center gap-4 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className="w-11 h-11 rounded-md bg-primary-subtle text-primary flex items-center justify-center shrink-0">
              <Building2 size={20} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-2xl font-bold text-text-primary leading-none">{totalDepts}</span>
              <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider">Total Departments</span>
            </div>
          </div>

          <div className="flex items-center gap-4 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className="w-11 h-11 rounded-md bg-primary-subtle text-primary flex items-center justify-center shrink-0">
              <Ticket size={20} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-2xl font-bold text-text-primary leading-none">{totalActiveTickets}</span>
              <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider">Active Tickets</span>
            </div>
          </div>

          <div className="flex items-center gap-4 py-4 px-5 bg-bg-elevated border border-border-default rounded-lg shadow-(--shadow-sm)">
            <div className="w-11 h-11 rounded-md bg-primary-subtle text-primary flex items-center justify-center shrink-0">
              <Users size={20} />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-2xl font-bold text-text-primary leading-none">{totalMembers}</span>
              <span className="text-xs font-medium text-text-tertiary uppercase tracking-wider">Total Members</span>
            </div>
          </div>
        </div>

        {/* Department card grid */}
        {loading ? (
          <EmptyState icon={<Building2 size={40} />} title="Loading departments…" description="Please wait while we fetch your departments." />
        ) : error ? (
          <EmptyState
            icon={<Building2 size={40} />}
            title="Failed to load departments"
            description={error}
            action={<Button onClick={() => void fetchDepartments()}>Retry</Button>}
          />
        ) : departments.length === 0 ? (
          <EmptyState
            icon={<Building2 size={40} />}
            title="No departments yet"
            description="Create your first department to start routing tickets."
            action={
              <Button leftIcon={<Plus size={16} />} onClick={open}>
                Create Department
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,_minmax(280px,_1fr))] gap-5 [@media(max-width:640px)]:grid-cols-[1fr]">
            {departments.map((dept) => (
              <DepartmentCard key={dept.id} department={dept} onClick={handleCardClick} />
            ))}
          </div>
        )}
      </div>

      <CreateDepartmentModal isOpen={isOpen} onClose={close} onSuccess={handleCreateSuccess} />
    </PageWrapper>
  );
}
