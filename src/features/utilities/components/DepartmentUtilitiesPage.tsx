import { useCallback, useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { format } from 'date-fns';
import { CalendarCheck2, CalendarOff, PackageCheck, PackageX, Wrench } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useAuthStore } from '@/store/authStore';
import { useToast } from '@/hooks/useToast';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Button, Badge, Input } from '@/components/ui/index';
import { EmptyState } from '@/components/shared/EmptyState';
import { utilitiesApi } from '@/api/utilities';
import type { Utility, UtilityOption } from '@/types/index';

function formatUntil(value: string): string {
  return format(new Date(value), "d MMM yyyy 'at' HH:mm");
}

/** `datetime-local` value for "now", so the picker can't go into the past. */
function localNow(): string {
  const d = new Date();
  d.setSeconds(0, 0);
  return format(d, "yyyy-MM-dd'T'HH:mm");
}

interface OptionRowProps {
  utilityId: string;
  option: UtilityOption;
  onChange: (updated: UtilityOption) => void;
}

function OptionRow({ utilityId, option, onChange }: OptionRowProps): ReactElement {
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState('');
  const [until, setUntil] = useState('');
  const [saving, setSaving] = useState(false);
  const untilInPast = !!until && new Date(until).getTime() <= Date.now();

  async function setAvailability(isAvailable: boolean): Promise<void> {
    setSaving(true);
    try {
      const updated = await utilitiesApi.updateOptionAvailability(
        utilityId,
        option.id,
        isAvailable
          ? { isAvailable: true }
          : { isAvailable: false, reason: reason.trim() || undefined, unavailableUntil: until ? new Date(until).toISOString() : undefined },
      );
      onChange(updated);
      setEditing(false);
      setReason('');
      setUntil('');
      toast({ type: 'success', message: isAvailable ? `${option.name} is available again.` : `${option.name} marked unavailable.` });
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to update availability.' });
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-3">
        <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-md', option.isAvailable ? 'bg-success-bg text-success' : 'bg-warning-bg text-warning-text')} aria-hidden="true">
          {option.isAvailable ? <PackageCheck size={16} /> : <PackageX size={16} />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-text-primary">{option.name}</span>
            {option.isAvailable ? (
              <Badge variant="success" size="sm" dot>Available</Badge>
            ) : (
              <Badge variant="warning" size="sm" dot>
                {option.unavailableUntil ? `Unavailable until ${formatUntil(option.unavailableUntil)}` : 'Unavailable until further notice'}
              </Badge>
            )}
          </div>
          {!option.isAvailable && option.unavailableReason && (
            <p className="mt-1 text-xs text-text-secondary">Reason: {option.unavailableReason}</p>
          )}
        </div>
        {!editing && (
          option.isAvailable ? (
            <Button variant="outline" size="sm" leftIcon={<PackageX size={14} />} onClick={() => setEditing(true)}>
              Mark unavailable
            </Button>
          ) : (
            <Button variant="outline" size="sm" leftIcon={<PackageCheck size={14} />} loading={saving} onClick={() => void setAvailability(true)}>
              Mark available now
            </Button>
          )
        )}
      </div>

      {editing && (
        <div className="flex flex-col gap-3 rounded-md border border-border-default bg-bg-subtle p-4">
          <div className="grid grid-cols-[1fr_1fr] gap-3 [@media(max-width:600px)]:grid-cols-[1fr]">
            <Input label="Reason (optional)" placeholder="e.g. Under maintenance" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
            <Input
              label="Unavailable until (optional)"
              type="datetime-local"
              min={localNow()}
              value={until}
              onChange={(e) => setUntil(e.target.value)}
              error={untilInPast ? 'Pick a time in the future' : undefined}
              hint={untilInPast ? undefined : 'Becomes available again automatically. Leave blank to release it yourself.'}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
            <Button size="sm" loading={saving} disabled={untilInPast} onClick={() => void setAvailability(false)}>Mark unavailable</Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function DepartmentUtilitiesPage(): ReactElement {
  const { toast } = useToast();
  const currentUser = useAuthStore((s) => s.currentUser);
  const departmentId = currentUser?.departmentId ?? '';
  const [utilities, setUtilities] = useState<Utility[] | null>(null);

  const load = useCallback(async () => {
    if (!departmentId) {
      setUtilities([]);
      return;
    }
    try {
      const res = await utilitiesApi.list({ departmentId });
      setUtilities(res.data);
    } catch (err) {
      setUtilities([]);
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to load utilities' });
    }
  }, [departmentId, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  function handleOptionChange(utilityId: string, updated: UtilityOption): void {
    setUtilities((prev) =>
      prev?.map((u) => (u.id === utilityId ? { ...u, options: u.options.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)) } : u)) ?? prev,
    );
  }

  const optionCount = utilities?.reduce((n, u) => n + u.options.length, 0) ?? 0;
  const unavailableCount = utilities?.reduce((n, u) => n + u.options.filter((o) => !o.isAvailable).length, 0) ?? 0;

  return (
    <PageWrapper
      title="Department Utilities"
      subtitle={
        utilities && utilities.length
          ? `${utilities.length} ${utilities.length === 1 ? 'utility' : 'utilities'} · ${unavailableCount} of ${optionCount} options unavailable`
          : 'Manage the availability of the utilities your department approves'
      }
    >
      {!utilities ? (
        <EmptyState title="Loading utilities…" description="Please wait." />
      ) : utilities.length === 0 ? (
        <EmptyState
          title="No utilities yet"
          description={departmentId ? 'No utilities are linked to your department. A root admin can attach them from the department page.' : "You're not in a department yet."}
        />
      ) : (
        <div className="flex flex-col gap-5">
          {utilities.map((utility) => (
            <section key={utility.id} className="overflow-hidden rounded-lg border border-border-default bg-bg-elevated shadow-(--shadow-sm)">
              <header className="flex items-start gap-4 border-b border-b-border-default bg-bg-subtle px-5 py-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary-subtle text-primary" aria-hidden="true">
                  <Wrench size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-text-primary">{utility.name}</h3>
                    {utility.status === 'inactive' && <Badge variant="default" size="sm">Inactive</Badge>}
                  </div>
                  {utility.description && <p className="mt-0.5 text-sm text-text-secondary">{utility.description}</p>}
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-xs text-text-tertiary">
                  {utility.calendar.enabled ? <CalendarCheck2 size={13} /> : <CalendarOff size={13} />}
                  {utility.calendar.enabled ? 'Calendar synced' : 'No calendar'}
                </span>
              </header>
              <div className="px-5 py-4">
                {utility.options.length === 0 ? (
                  <p className="text-sm text-text-tertiary">This utility has no bookable options.</p>
                ) : (
                  <ul className="divide-y divide-border-subtle">
                    {utility.options.map((option) => (
                      <OptionRow key={option.id} utilityId={utility.id} option={option} onChange={(updated) => handleOptionChange(utility.id, updated)} />
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </PageWrapper>
  );
}
