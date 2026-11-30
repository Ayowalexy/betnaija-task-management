import type { ReactElement } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button, Input, Select } from '@/components/ui/index';
import type { Granularity, InsightFilters, DatePreset } from '@/services/insights';
import type { Department } from '@/types/index';
import { DATE_PRESET_OPTIONS, DEFAULT_FILTERS, GRANULARITY_OPTIONS, PRIORITY_OPTIONS, STATUS_OPTIONS } from '../constants';
import { MultiSelect } from './MultiSelect';
import styles from './InsightFiltersBar.module.css';

interface Props {
  value: InsightFilters;
  onChange: (next: InsightFilters) => void;
  departments: Department[];
  /** Dept heads are locked to their own department, so the picker is hidden for them. */
  showDepartments: boolean;
  showPriority?: boolean;
  showStatus?: boolean;
  showInterval?: boolean;
}

export function InsightFiltersBar({ value, onChange, departments, showDepartments, showPriority = true, showStatus = true, showInterval = true }: Props): ReactElement {
  const set = (patch: Partial<InsightFilters>) => onChange({ ...value, ...patch });
  const isDirty =
    value.datePreset !== DEFAULT_FILTERS.datePreset ||
    !!value.departmentIds?.length ||
    !!value.priorities?.length ||
    !!value.statuses?.length ||
    (value.granularity ?? 'auto') !== 'auto';

  return (
    <div className={styles.bar} role="group" aria-label="Insight filters">
      <Select
        label="Period"
        options={DATE_PRESET_OPTIONS}
        value={value.datePreset}
        onChange={(e) => set({ datePreset: e.target.value as DatePreset })}
        wrapperClassName={styles.field}
      />
      {value.datePreset === 'custom' && (
        <>
          <Input type="date" label="From" value={value.dateFrom ?? ''} max={value.dateTo} onChange={(e) => set({ dateFrom: e.target.value })} wrapperClassName={styles.date} />
          <Input type="date" label="To" value={value.dateTo ?? ''} min={value.dateFrom} onChange={(e) => set({ dateTo: e.target.value })} wrapperClassName={styles.date} />
        </>
      )}
      {showDepartments && (
        <MultiSelect
          label="Departments"
          allLabel="All departments"
          options={departments.map((d) => ({ value: d.id, label: d.name }))}
          value={value.departmentIds ?? []}
          onChange={(departmentIds) => set({ departmentIds })}
        />
      )}
      {showPriority && (
        <MultiSelect label="Priority" allLabel="All priorities" options={PRIORITY_OPTIONS} value={value.priorities ?? []} onChange={(priorities) => set({ priorities })} />
      )}
      {showStatus && (
        <MultiSelect label="Status" allLabel="All statuses" options={STATUS_OPTIONS} value={value.statuses ?? []} onChange={(statuses) => set({ statuses })} />
      )}
      {showInterval && (
      <Select
        label="Interval"
        options={GRANULARITY_OPTIONS}
        value={value.granularity ?? 'auto'}
        onChange={(e) => set({ granularity: e.target.value as Granularity })}
        wrapperClassName={styles.field}
      />
      )}
      {isDirty && (
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<RotateCcw size={13} />}
          onClick={() => onChange({ ...DEFAULT_FILTERS, sections: value.sections })}
          className={styles.reset}
        >
          Reset
        </Button>
      )}
    </div>
  );
}
