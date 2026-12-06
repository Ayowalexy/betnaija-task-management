import { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, X, RotateCcw } from 'lucide-react';
import type { UtilityRequestFilters as UtilityRequestFiltersState, Department, Utility } from '@/types/index.js';
import { Input } from '@/components/ui/index.js';
import { Checkbox } from '@/components/ui/index.js';
import { Button } from '@/components/ui/index.js';

const SEARCH_DEBOUNCE_MS = 300;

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

interface UtilityRequestFiltersProps {
  filters: UtilityRequestFiltersState;
  onFilterChange: (filters: Partial<UtilityRequestFiltersState>) => void;
  onReset: () => void;
  departments: Department[];
  utilities: Utility[];
}

export function UtilityRequestFilters({
  filters,
  onFilterChange,
  onReset,
  departments,
  utilities,
}: UtilityRequestFiltersProps) {
  function toggleDept(id: string) {
    const next = filters.departmentIds.includes(id)
      ? filters.departmentIds.filter((d) => d !== id)
      : [...filters.departmentIds, id];
    onFilterChange({ departmentIds: next });
  }

  function toggleUtility(id: string) {
    const next = filters.utilityIds.includes(id)
      ? filters.utilityIds.filter((u) => u !== id)
      : [...filters.utilityIds, id];
    onFilterChange({ utilityIds: next });
  }

  // Typing updates the box at once but only queries the server once the user pauses.
  const [searchText, setSearchText] = useState(filters.search);
  useEffect(() => setSearchText(filters.search), [filters.search]);
  useEffect(() => {
    if (searchText.trim() === filters.search) return;
    const t = setTimeout(() => onFilterChange({ search: searchText }), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [searchText, filters.search, onFilterChange]);

  // Status is chosen with the list's tabs, so it isn't part of this bar.
  const hasFilters =
    filters.departmentIds.length > 0 || filters.utilityIds.length > 0 ||
    filters.dateFrom || filters.dateTo || filters.search;

  return (
    <div className="flex items-center gap-3 flex-wrap py-3 px-0">
      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
        {/* The clear button sits beside the Input, not in its rightIcon slot, which is decorative (pointer-events-none). */}
        <div className="relative w-55 shrink-0">
          <Input
            placeholder="Search requests…"
            leftIcon={<Search size={14} />}
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            className="pr-9"
          />
          {searchText && (
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer p-0 text-text-tertiary flex items-center hover:text-text-primary" onClick={() => { setSearchText(''); onFilterChange({ search: '' }); }} aria-label="Clear search">
              <X size={12} />
            </button>
          )}
        </div>
        <MultiSelectDropdown
          label="Utility"
          options={utilities.map((u) => ({ value: u.id, label: u.name }))}
          selected={filters.utilityIds}
          onToggle={toggleUtility}
        />
        {departments.length > 0 && (
          <MultiSelectDropdown
            label="Department"
            options={departments.map((d) => ({ value: d.id, label: d.name }))}
            selected={filters.departmentIds}
            onToggle={toggleDept}
          />
        )}
        <input
          type="date"
          className="py-2 px-3 bg-bg-elevated border border-border-default rounded-md text-sm text-text-secondary cursor-pointer transition-colors duration-100 ease-ui h-9 hover:border-border-strong focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus)"
          value={filters.dateFrom ?? ''}
          max={filters.dateTo ?? undefined}
          onChange={(e) => onFilterChange({ dateFrom: e.target.value || null })}
          aria-label="From date"
        />
        <input
          type="date"
          className="py-2 px-3 bg-bg-elevated border border-border-default rounded-md text-sm text-text-secondary cursor-pointer transition-colors duration-100 ease-ui h-9 hover:border-border-strong focus:outline-none focus:border-border-focus focus:shadow-(--shadow-focus)"
          value={filters.dateTo ?? ''}
          min={filters.dateFrom ?? undefined}
          onChange={(e) => onFilterChange({ dateTo: e.target.value || null })}
          aria-label="To date"
        />
      </div>
      {hasFilters && (
        <Button variant="ghost" size="sm" leftIcon={<RotateCcw size={13} />} onClick={onReset}>
          Reset
        </Button>
      )}
    </div>
  );
}
