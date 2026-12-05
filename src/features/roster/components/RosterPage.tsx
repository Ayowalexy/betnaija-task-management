import { cn } from '@/lib/cn';
import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Upload } from 'lucide-react';
import {
  format, addDays, addWeeks, addMonths, isToday, isSameMonth, isValid, parseISO, differenceInCalendarDays,
} from 'date-fns';
import type { Shift, User } from '@/types/index';
import type { CreateShiftPayload } from '@/api/roster';
import { useDepartments } from '@/queries/departments';
import { useCreateShift, useDeleteShift, useUpdateShift } from '@/queries/roster';
import { useToast } from '@/hooks/useToast';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { useAuthStore } from '@/store/authStore';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button } from '@/components/ui/index';
import { useRoster, toYmd } from '../hooks/useRoster';
import type { RosterView } from '../hooks/useRoster';
import type { ShiftBlock as ShiftBlockData } from '../types';
import { RosterImportModal } from './RosterImportModal';
import { ShiftBlock } from './ShiftBlock';
import { AddShiftModal } from './AddShiftModal';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const NAV_BTN_CLASS =
  'flex items-center gap-1 py-1 px-3 border border-border-default bg-bg-elevated rounded-md text-sm text-text-secondary cursor-pointer transition-all duration-100 ease-ui hover:border-primary hover:text-primary hover:bg-primary-subtle';
const SEGMENT_BTN_CLASS =
  'py-1 px-3 border-0 bg-transparent rounded-sm text-sm font-medium text-text-tertiary cursor-pointer transition-colors duration-100 ease-ui hover:text-text-primary';

export function RosterPage() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const role = currentUser?.role;
  const isAdmin = role === 'root_admin';
  const canManage = isAdmin || role === 'dept_head';

  // View, visible date and (admins only) department live in the URL so a roster view can be shared/reloaded.
  const view: RosterView = searchParams.get('view') === 'month' ? 'month' : 'week';
  const dateParam = searchParams.get('date');
  const anchor = useMemo(() => {
    const d = dateParam ? parseISO(dateParam) : new Date();
    return isValid(d) ? d : new Date();
  }, [dateParam]);

  const updateParams = useCallback((patch: Record<string, string | null>) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  // Root admins have no department of their own — they pick one. Dept heads are fixed to theirs;
  // team members see only their own shifts (enforced by the API).
  const departmentsQuery = useDepartments({ limit: 100 }, { enabled: isAdmin });
  const departments = useMemo(() => departmentsQuery.data?.data ?? [], [departmentsQuery.data]);

  const departmentId = isAdmin
    ? (searchParams.get('dept') ?? departments[0]?.id ?? '')
    : (currentUser?.departmentId ?? '');
  const departmentName = isAdmin
    ? departments.find((d) => d.id === departmentId)?.name
    : currentUser?.departmentName ?? undefined;

  const { rangeStart, rangeEnd, gridStart, gridEnd, blocks, isPending, isFetching, error: rosterError, refetch } = useRoster({
    departmentId: departmentId || undefined,
    view,
    anchor,
    enabled: isAdmin ? !!departmentId : !!currentUser,
  });

  const [shiftModal, setShiftModal] = useState<{ shift: Shift | null; date?: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ shift: Shift; user: User } | null>(null);
  const createShift = useCreateShift();
  const updateShift = useUpdateShift();
  const deleteShift = useDeleteShift();

  const loading = isFetching;
  const error = isAdmin && departmentsQuery.isError
    ? `Could not load departments: ${departmentsQuery.error.message}`
    : rosterError;
  const retry = () => {
    if (isAdmin && departmentsQuery.isError) void departmentsQuery.refetch();
    else refetch();
  };

  const blocksByDate = useMemo(() => {
    const map = new Map<string, ShiftBlockData[]>();
    for (const b of blocks) {
      const list = map.get(b.shift.date) ?? [];
      list.push(b);
      map.set(b.shift.date, list);
    }
    return map;
  }, [blocks]);

  const days = useMemo(
    () => Array.from({ length: differenceInCalendarDays(gridEnd, gridStart) + 1 }, (_, i) => addDays(gridStart, i)),
    [gridStart, gridEnd],
  );

  const rangeLabel = view === 'month'
    ? format(anchor, 'MMMM yyyy')
    : `${format(rangeStart, 'MMM d')} – ${format(rangeEnd, 'MMM d, yyyy')}`;
  const subtitle = [departmentName, rangeLabel].filter(Boolean).join(' · ');

  function step(dir: 1 | -1) {
    const next = view === 'month' ? addMonths(anchor, dir) : addWeeks(anchor, dir);
    updateParams({ date: toYmd(next) });
  }

  async function handleSaveShift(payload: CreateShiftPayload) {
    const editing = shiftModal?.shift;
    if (editing) {
      await updateShift.mutateAsync({
        id: editing.id,
        payload: { userId: payload.userId, date: payload.date, startTime: payload.startTime, endTime: payload.endTime },
      });
      toast({ type: 'success', message: 'Shift updated' });
    } else {
      await createShift.mutateAsync(payload);
      toast({ type: 'success', message: 'Shift added successfully' });
    }
  }

  function confirmRemove() {
    if (!removeTarget) return;
    const target = removeTarget;
    deleteShift.mutate(target.shift.id, {
      onSuccess: () => {
        toast({ type: 'success', message: `${target.user.name} removed from the roster` });
        setRemoveTarget(null);
      },
      onError: (err) => toast({ type: 'error', message: err.message || 'Failed to remove shift' }),
    });
  }

  const blockHandlers = (sb: ShiftBlockData) =>
    canManage
      ? { onEdit: (shift: Shift) => setShiftModal({ shift }), onDelete: () => setRemoveTarget(sb) }
      : {};

  const openAddForDay = (dateStr: string) => {
    if (canManage && departmentId) setShiftModal({ shift: null, date: dateStr });
  };

  return (
    <PageWrapper
      title={canManage ? 'Roster' : 'My Shifts'}
      subtitle={subtitle}
      actions={canManage ? (
        <div className="flex gap-2">
          <Button variant="outline" size="sm" leftIcon={<Upload size={14} />} onClick={() => setImportOpen(true)} disabled={!departmentId}>
            Import Excel
          </Button>
          <Button variant="primary" size="sm" leftIcon={<Plus size={14} />} onClick={() => setShiftModal({ shift: null })} disabled={!departmentId}>
            Add Shift
          </Button>
        </div>
      ) : undefined}
    >
      <div className="flex flex-wrap items-center gap-3 bg-card-bg border border-card-border rounded-lg py-3 px-4 mb-5">
        <button className={NAV_BTN_CLASS} onClick={() => step(-1)} type="button">
          <ChevronLeft size={14} /> Prev {view === 'month' ? 'Month' : 'Week'}
        </button>
        <span className="text-sm font-semibold text-text-primary min-w-45 text-center">{rangeLabel}</span>
        <button className={NAV_BTN_CLASS} onClick={() => step(1)} type="button">
          Next {view === 'month' ? 'Month' : 'Week'} <ChevronRight size={14} />
        </button>
        <button className={NAV_BTN_CLASS} onClick={() => updateParams({ date: null })} type="button">
          Today
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          {isAdmin && (
            <select
              className="h-8 rounded-md border border-border-default bg-bg-elevated px-2 text-sm text-text-primary outline-none"
              value={departmentId}
              onChange={(e) => updateParams({ dept: e.target.value })}
              aria-label="Department"
            >
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          )}
          <div className="inline-flex items-center gap-1 bg-bg-subtle rounded-md p-1" role="tablist" aria-label="Roster view">
            {(['week', 'month'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                className={cn(SEGMENT_BTN_CLASS, view === v && 'bg-bg-elevated text-text-primary shadow-(--shadow-xs)')}
                onClick={() => updateParams({ view: v === 'week' ? null : v })}
              >
                {v === 'week' ? 'Week' : 'Month'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md border border-error-border bg-error-bg py-3 px-4 text-sm text-error-text" role="alert">
          {error}{' '}
          <button type="button" className="border-0 bg-transparent p-0 font-medium underline cursor-pointer text-error-text" onClick={retry}>Retry</button>
        </div>
      )}

      {view === 'week' ? (
        <div className={cn('grid grid-cols-7 gap-2 min-h-75', loading && 'opacity-60')} aria-busy={loading}>
          {days.map((day, idx) => {
            const dateStr = toYmd(day);
            const dayShifts = blocksByDate.get(dateStr) ?? [];
            const todayDay = isToday(day);

            return (
              <div key={dateStr} className={cn('bg-card-bg border border-card-border rounded-lg overflow-hidden', todayDay && 'border-primary ring-1 ring-primary')}>
                <div className="py-2 px-2 border-b border-b-border-subtle text-center bg-bg-subtle">
                  <div className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{DAY_NAMES[idx % 7]}</div>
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
                    canManage && departmentId ? (
                      <button type="button" className="block w-full border-0 bg-transparent text-xs text-text-disabled text-center py-4 px-0 cursor-pointer hover:text-primary" onClick={() => openAddForDay(dateStr)}>
                        No shifts
                      </button>
                    ) : (
                      <p className="text-xs text-text-disabled text-center py-4 px-0">{isPending ? 'Loading…' : 'No shifts'}</p>
                    )
                  ) : (
                    dayShifts.map((sb) => (
                      <ShiftBlock key={sb.shift.id} shift={sb.shift} user={sb.user} {...blockHandlers(sb)} />
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={cn('bg-card-bg border border-card-border rounded-lg overflow-hidden', loading && 'opacity-60')} aria-busy={loading}>
          <div className="grid grid-cols-7 border-b border-b-border-subtle bg-bg-subtle">
            {DAY_NAMES.map((d) => (
              <div key={d} className="py-2 text-center text-xs font-semibold text-text-secondary uppercase tracking-wider">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((day) => {
              const dateStr = toYmd(day);
              const dayShifts = blocksByDate.get(dateStr) ?? [];
              const inMonth = isSameMonth(day, addDays(gridStart, 14));
              const todayDay = isToday(day);
              return (
                <div
                  key={dateStr}
                  className={cn(
                    'min-h-28 border-b border-r border-border-subtle p-1.5 [&:nth-child(7n)]:border-r-0',
                    !inMonth && 'bg-bg-subtle',
                  )}
                >
                  <div className="mb-1 flex items-center justify-between">
                    <span
                      className={cn(
                        'inline-flex h-5.5 min-w-5.5 items-center justify-center rounded-full text-xs font-semibold',
                        todayDay ? 'bg-primary text-primary-text' : inMonth ? 'text-text-primary' : 'text-text-disabled',
                      )}
                    >
                      {format(day, 'd')}
                    </span>
                    {canManage && departmentId && (
                      <button
                        type="button"
                        className="inline-flex h-5 w-5 items-center justify-center rounded-sm border-0 bg-transparent text-text-tertiary cursor-pointer hover:bg-primary-subtle hover:text-primary"
                        onClick={() => openAddForDay(dateStr)}
                        aria-label={`Add a shift on ${format(day, 'MMM d')}`}
                      >
                        <Plus size={12} />
                      </button>
                    )}
                  </div>
                  {dayShifts.map((sb) => (
                    <ShiftBlock key={sb.shift.id} shift={sb.shift} user={sb.user} compact {...blockHandlers(sb)} />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {!isFetching && !error && blocks.length === 0 && (
        <p className="mt-4 text-center text-sm text-text-tertiary">
          {canManage ? 'No shifts scheduled in this period.' : 'You have no shifts scheduled in this period.'}
        </p>
      )}

      {canManage && departmentId && (
        <>
          <AddShiftModal
            isOpen={!!shiftModal}
            onClose={() => setShiftModal(null)}
            onSubmit={handleSaveShift}
            departmentId={departmentId}
            shift={shiftModal?.shift ?? null}
            defaultDate={shiftModal?.date}
          />

          <RosterImportModal
            isOpen={importOpen}
            onClose={() => setImportOpen(false)}
            departmentId={departmentId}
            departmentName={departmentName}
            sampleWeekStart={view === 'week' ? addDays(rangeStart, 7) : undefined}
          />
        </>
      )}

      <ConfirmDialog
        isOpen={!!removeTarget}
        onClose={() => !deleteShift.isPending && setRemoveTarget(null)}
        onConfirm={confirmRemove}
        loading={deleteShift.isPending}
        danger
        title="Remove from roster?"
        description={
          removeTarget
            ? `${removeTarget.user.name} will be taken off the ${removeTarget.shift.startTime}–${removeTarget.shift.endTime} shift on ${format(parseISO(removeTarget.shift.date), 'EEEE, MMM d')}. Tickets routed by roster will no longer go to them for that shift.`
            : ''
        }
        confirmLabel="Remove shift"
      />
    </PageWrapper>
  );
}

