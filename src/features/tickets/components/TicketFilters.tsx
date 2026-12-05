import { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, X, RotateCcw } from 'lucide-react';
import type { TicketFilters, Department, TicketStatus, TicketPriority } from '@/types/index';
import { Input, Checkbox, Button } from '@/components/ui/index';

const STATUSES: TicketStatus[] = ['open', 'in_progress', 'pending', 'transferred', 'escalated', 'resolved', 'defaulted', 'closed', 'rejected'];
const STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Open', in_progress: 'In Progress', pending: 'Pending',
  transferred: 'Transferred', escalated: 'Escalated', resolved: 'Resolved',
  defaulted: 'Defaulted', closed: 'Closed', rejected: 'Rejected',
};
const PRIORITIES: TicketPriority[] = ['low', 'medium', 'high', 'critical'];
const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: 'Low', medium: 'Medium', high: 'High', critical: 'Critical',
};

interface MultiSelectDropdownProps {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onToggle: (value: string) => void;
}

function MultiSelectDropdown({ label, options, selected, onToggle }: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button type="button" className="inline-flex items-center gap-1 py-2 px-3 bg-bg-elevated border border-border-default rounded-md text-sm text-text-secondary cursor-pointer whitespace-nowrap transition-colors duration-100 ease-ui hover:border-border-strong" onClick={() => setOpen((v) => !v)}>
        <span>{label}{selected.length > 0 ? ` (${selected.length})` : ''}</span>
        <ChevronDown size={14} className={open ? 'rotate-180' : ''} />
      </button>
      {open && (
        <div className="absolute top-[calc(100%_+_var(--space-1))] left-0 z-(--z-dropdown) bg-bg-elevated border border-border-default rounded-md shadow-(--shadow-md) min-w-45 p-2 flex flex-col gap-0.5">
          {options.map((opt) => (
            <Checkbox
              key={opt.value}
              label={opt.label}
              checked={selected.includes(opt.value)}
              onChange={() => onToggle(opt.value)}
              className="py-1 px-2 rounded-sm cursor-pointer w-full hover:bg-bg-subtle"
            />
          ))}
        </div>
      )}
    </div>
  );
}

const dateInputClass =
  'h-9 cursor-pointer rounded-md border border-border-default bg-bg-elevated px-3 py-2 text-sm text-text-secondary transition-colors duration-100 ease-ui hover:border-border-strong focus:border-border-focus focus:shadow-(--shadow-focus) focus:outline-none';

/** Date inputs inside the bordered "SLA breach" group carry no chrome of their own. */
const groupedDateInputClass =
  'h-auto w-32.5 cursor-pointer border-0 bg-transparent px-1 py-0 text-sm text-text-secondary shadow-none outline-none';

export interface AssigneeOption {
  id: string;
  name: string;
}

interface TicketFiltersProps {
  filters: TicketFilters;
  onFilterChange: (filters: Partial<TicketFilters>) => void;
  onReset: () => void;
  departments: Department[];
  users: AssigneeOption[];
  /** Cross-department filtering is a super-admin tool only. */
  showDepartmentFilter?: boolean;
  showAssigneeFilter?: boolean;
}

export function TicketFilters({ filters, onFilterChange, onReset, departments, users, showDepartmentFilter = false, showAssigneeFilter = true }: TicketFiltersProps) {
  function toggleDept(id: string) {
    const next = filters.departmentIds.includes(id)
      ? filters.departmentIds.filter((d) => d !== id)
      : [...filters.departmentIds, id];
    onFilterChange({ departmentIds: next });
  }

  function toggleStatus(s: string) {
    const status = s as TicketStatus;
    const next = filters.statuses.includes(status)
      ? filters.statuses.filter((x) => x !== status)
      : [...filters.statuses, status];
    onFilterChange({ statuses: next });
  }

  function togglePriority(p: string) {
    const priority = p as TicketPriority;
    const next = filters.priorities.includes(priority)
      ? filters.priorities.filter((x) => x !== priority)
      : [...filters.priorities, priority];
    onFilterChange({ priorities: next });
  }

  const hasFilters =
    (showDepartmentFilter && filters.departmentIds.length > 0) || filters.statuses.length > 0 ||
    filters.priorities.length > 0 || (showAssigneeFilter && filters.assigneeId) ||
    filters.dateFrom || filters.dateTo ||
    filters.slaBreachedFrom || filters.slaBreachedTo || filters.search;

  return (
    <div className="flex items-center gap-3 flex-wrap py-3 px-0">
      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
        <Input
          placeholder="Search tickets…"
          leftIcon={<Search size={14} />}
          value={filters.search}
          onChange={(e) => onFilterChange({ search: e.target.value })}
          rightIcon={filters.search ? (
            <button type="button" className="bg-transparent border-0 cursor-pointer p-0 text-text-tertiary flex items-center hover:text-text-primary" onClick={() => onFilterChange({ search: '' })} aria-label="Clear search">
              <X size={12} />
            </button>
          ) : undefined}
          wrapperClassName={'w-55 shrink-0'}
        />
        {showDepartmentFilter && (
          <MultiSelectDropdown
            label="Department"
            options={departments.map((d) => ({ value: d.id, label: d.name }))}
            selected={filters.departmentIds}
            onToggle={toggleDept}
          />
        )}
        <MultiSelectDropdown
          label="Status"
          options={STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] }))}
          selected={filters.statuses}
          onToggle={toggleStatus}
        />
        <MultiSelectDropdown
          label="Priority"
          options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))}
          selected={filters.priorities}
          onToggle={togglePriority}
        />
        {showAssigneeFilter && (
          <select
            className="py-2 px-3 bg-bg-elevated border border-border-default rounded-md text-sm text-text-secondary cursor-pointer transition-colors duration-100 ease-ui h-9 hover:border-border-strong focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus)"
            value={filters.assigneeId ?? ''}
            onChange={(e) => onFilterChange({ assigneeId: e.target.value || null })}
            aria-label="Filter by assignee"
          >
            <option value="">All Assignees</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        )}
        <input
          type="date"
          className={dateInputClass}
          value={filters.dateFrom ?? ''}
          onChange={(e) => onFilterChange({ dateFrom: e.target.value || null })}
          aria-label="From date"
        />
        <input
          type="date"
          className={dateInputClass}
          value={filters.dateTo ?? ''}
          onChange={(e) => onFilterChange({ dateTo: e.target.value || null })}
          aria-label="To date"
        />
        <div className="flex items-center gap-1 bg-bg-elevated border border-border-default rounded-md py-0 px-2 h-9 shrink-0">
          <span className="text-xs font-semibold text-text-tertiary whitespace-nowrap border-r border-r-border-default leading-none mr-1 pr-1">SLA breach</span>
          <input
            type="date"
            className={groupedDateInputClass}
            value={filters.slaBreachedFrom ?? ''}
            onChange={(e) => onFilterChange({ slaBreachedFrom: e.target.value || null })}
            aria-label="SLA breach from date"
            title="SLA breached from"
          />
          <span className="text-text-tertiary text-xs">—</span>
          <input
            type="date"
            className={groupedDateInputClass}
            value={filters.slaBreachedTo ?? ''}
            onChange={(e) => onFilterChange({ slaBreachedTo: e.target.value || null })}
            aria-label="SLA breach to date"
            title="SLA breached to"
          />
        </div>
      </div>
      {hasFilters && (
        <Button variant="ghost" size="sm" leftIcon={<RotateCcw size={13} />} onClick={onReset}>
          Reset
        </Button>
      )}
    </div>
  );
}
