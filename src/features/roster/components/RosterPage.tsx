import { cn } from '@/lib/cn';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Upload } from 'lucide-react';
import { format, addDays, isToday } from 'date-fns';
import type { Shift, User } from '../../../types/index';
import { useToast } from '../../../hooks/useToast';
import { recordAudit } from '../../../store/auditStore';
import { ConfirmDialog } from '../../../components/shared/ConfirmDialog';
import { DEPARTMENTS, getDeptById } from '../../../mocks/departments';
import { RosterImportModal } from './RosterImportModal';
import { useAuthStore } from '../../../store/authStore';
import { PageWrapper } from '../../../components/layout/PageWrapper';
import { Button } from '../../../components/ui/index';
import { useRoster } from '../hooks/useRoster';
import { ShiftBlock } from './ShiftBlock';
import { AddShiftModal } from './AddShiftModal';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function RosterPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const [searchParams, setSearchParams] = useSearchParams();
  const role = currentUser?.role;
  const isAdmin = role === 'root_admin';
  const canManage = isAdmin || role === 'dept_head';

  // Root admins have no department of their own — they pick one (kept in the URL). Dept heads
  // are fixed to theirs; team members see only their own shifts, read-only.
  const departmentId = isAdmin
    ? (searchParams.get('dept') ?? DEPARTMENTS[0]?.id ?? '')
    : (currentUser?.departmentId ?? 'tech');
  const { weekStart, weekEnd, nextWeek, prevWeek, currentWeekShifts, addShift, deleteShift } = useRoster(
    canManage ? departmentId : null,
    canManage ? {} : { userId: currentUser?.id },
  );
  const departmentName = canManage ? getDeptById(departmentId)?.name : undefined;
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ shift: Shift; user: User } | null>(null);
  const { toast } = useToast();

  function confirmRemove(): void {
    if (!removeTarget) return;
    deleteShift(removeTarget.shift.id);
    recordAudit({ action: 'delete', entityType: 'shift', entityId: removeTarget.shift.id });
    toast({ type: 'success', message: `${removeTarget.user.name} removed from the roster` });
    setRemoveTarget(null);
  }

  const weekLabel = `${format(weekStart, 'MMM d')} – ${format(weekEnd, 'MMM d, yyyy')}`;

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <PageWrapper
      title={canManage ? 'Roster' : 'My Shifts'}
      subtitle={[departmentName, weekLabel].filter(Boolean).join(' · ')}
      actions={canManage ? (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" leftIcon={<Upload size={14} />} onClick={() => setImportOpen(true)}>
            Import Excel
          </Button>
          <Button variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={() => setAddOpen(true)}>
            Add Shift
          </Button>
        </div>
      ) : undefined}
    >
      <div className="flex items-center gap-3 bg-card-bg border border-card-border rounded-lg py-3 px-4 mb-5">
        <button className="flex items-center gap-1 py-1 px-3 border border-border-default bg-bg-elevated rounded-md text-sm text-text-secondary cursor-pointer transition-all duration-100 ease-ui hover:border-primary hover:text-primary hover:bg-primary-subtle" onClick={prevWeek} type="button">
          <ChevronLeft size={14} /> Prev Week
        </button>
        <span className="text-sm font-semibold text-text-primary min-w-45 text-center">{weekLabel}</span>
        <button className="flex items-center gap-1 py-1 px-3 border border-border-default bg-bg-elevated rounded-md text-sm text-text-secondary cursor-pointer transition-all duration-100 ease-ui hover:border-primary hover:text-primary hover:bg-primary-subtle" onClick={nextWeek} type="button">
          Next Week <ChevronRight size={14} />
        </button>
        {isAdmin && (
          <select
            className="ml-auto h-8 rounded-md border border-border-default bg-bg-elevated px-2 text-sm text-text-primary outline-none"
            value={departmentId}
            onChange={(e) => setSearchParams((prev) => { const next = new URLSearchParams(prev); next.set('dept', e.target.value); return next; }, { replace: true })}
            aria-label="Department"
          >
            {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        )}
      </div>

      <div className="grid grid-cols-7 gap-2 min-h-75">
        {days.map((day, idx) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const dayShifts = currentWeekShifts.filter((sb) => sb.shift.date === dateStr);
          const todayDay = isToday(day);

          return (
            <div key={dateStr} className={cn('bg-card-bg border border-card-border rounded-lg overflow-hidden', todayDay && 'border-primary ring-1 ring-primary')}>
              <div className="py-2 px-2 border-b border-b-border-subtle text-center bg-bg-subtle">
                <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{DAY_NAMES[idx]}</div>
                {todayDay ? (
                  <div className="text-sm font-semibold text-primary mt-0.5">
                    <span className="inline-block bg-primary text-primary-text rounded-full w-5.5 h-5.5 leading-[22px] text-xs">{format(day, 'd')}</span>
                  </div>
                ) : (
                  <div className="text-sm font-semibold text-text-primary mt-0.5">{format(day, 'd')}</div>
                )}
              </div>
              <div className="p-2 min-h-30">
                {dayShifts.length === 0 ? (
                  <p className="text-xs text-text-disabled text-center py-4 px-0">No shifts</p>
                ) : (
                  dayShifts.map((sb) => (
                    <ShiftBlock key={sb.shift.id} shift={sb.shift} user={sb.user} onDelete={canManage ? () => setRemoveTarget(sb) : undefined} />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

      {canManage && (
      <>
      <AddShiftModal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        onAdd={addShift}
        departmentId={departmentId}
      />

      <RosterImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        departmentId={departmentId}
        departmentName={getDeptById(departmentId)?.name}
        onImported={() => {}}
        sampleWeekStart={addDays(weekStart, 7)}
      />
      </>
      )}

      <ConfirmDialog
        isOpen={!!removeTarget}
        onClose={() => setRemoveTarget(null)}
        onConfirm={confirmRemove}
        danger
        title="Remove from roster?"
        description={
          removeTarget
            ? `${removeTarget.user.name} will be taken off the ${removeTarget.shift.startTime}–${removeTarget.shift.endTime} shift on ${format(new Date(`${removeTarget.shift.date}T00:00:00`), 'EEEE, MMM d')}. Tickets routed by roster will no longer go to them for that shift.`
            : ''
        }
        confirmLabel="Remove shift"
      />
    </PageWrapper>
  );
}
