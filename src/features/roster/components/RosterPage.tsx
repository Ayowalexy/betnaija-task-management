import { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Upload } from 'lucide-react';
import { format, addDays, isToday } from 'date-fns';
import type { Shift, User } from '../../../types/index';
import { useToast } from '../../../hooks/useToast';
import { recordAudit } from '../../../store/auditStore';
import { ConfirmDialog } from '../../../components/shared/ConfirmDialog';
import { getDeptById } from '../../../mocks/departments';
import { RosterImportModal } from './RosterImportModal';
import { useAuthStore } from '../../../store/authStore';
import { PageWrapper } from '../../../components/layout/PageWrapper';
import { Button } from '../../../components/ui/index';
import { useRoster } from '../hooks/useRoster';
import { ShiftBlock } from './ShiftBlock';
import { AddShiftModal } from './AddShiftModal';
import styles from './RosterPage.module.css';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function RosterPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const departmentId = currentUser?.departmentId ?? 'tech';
  const { weekStart, weekEnd, nextWeek, prevWeek, currentWeekShifts, addShift, deleteShift } = useRoster(departmentId);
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
      title="Roster"
      subtitle={weekLabel}
      actions={
        <div className={styles.actions}>
          <Button variant="outline" size="sm" leftIcon={<Upload size={14} />} onClick={() => setImportOpen(true)}>
            Import Excel
          </Button>
          <Button variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={() => setAddOpen(true)}>
            Add Shift
          </Button>
        </div>
      }
    >
      <div className={styles.weekNav}>
        <button className={styles.navBtn} onClick={prevWeek} type="button">
          <ChevronLeft size={14} /> Prev Week
        </button>
        <span className={styles.weekLabel}>{weekLabel}</span>
        <button className={styles.navBtn} onClick={nextWeek} type="button">
          Next Week <ChevronRight size={14} />
        </button>
      </div>

      <div className={styles.grid}>
        {days.map((day, idx) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const dayShifts = currentWeekShifts.filter((sb) => sb.shift.date === dateStr);
          const todayDay = isToday(day);

          return (
            <div key={dateStr} className={`${styles.dayCol}${todayDay ? ` ${styles.today}` : ''}`}>
              <div className={styles.dayHeader}>
                <div className={styles.dayName}>{DAY_NAMES[idx]}</div>
                {todayDay ? (
                  <div className={styles.dayDate}>
                    <span className={styles.todayBadge}>{format(day, 'd')}</span>
                  </div>
                ) : (
                  <div className={styles.dayDate}>{format(day, 'd')}</div>
                )}
              </div>
              <div className={styles.dayBody}>
                {dayShifts.length === 0 ? (
                  <p className={styles.noShifts}>No shifts</p>
                ) : (
                  dayShifts.map((sb) => (
                    <ShiftBlock key={sb.shift.id} shift={sb.shift} user={sb.user} onDelete={() => setRemoveTarget(sb)} />
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>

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
