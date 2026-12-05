import { cn } from '@/lib/cn';
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { Button, Checkbox, Input, Modal, Textarea } from '@/components/ui/index';
import { useToast } from '@/hooks/useToast';
import { useCreateReport, useUpdateReport } from '@/queries/reports';
import type { SavedReport } from '@/api/reports';
import type { InsightFilters, InsightSection } from '@/api/insights';
import type { Department } from '@/types/index';
import { ALL_SECTIONS, DEFAULT_FILTERS, SECTION_META } from '../../constants';
import { isQueryable } from '../../filterParams';
import { InsightFiltersBar } from '../InsightFiltersBar';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  departments: Department[];
  /** Editing an existing report; otherwise a new one is created. */
  report?: SavedReport | null;
  /** Prefill for a new report (e.g. the dashboard's current filters). */
  initialConfig?: InsightFilters;
  onSaved?: (report: SavedReport) => void;
}

export function ReportBuilderModal({ isOpen, onClose, departments, report, initialConfig, onSaved }: Props): ReactElement {
  const { toast } = useToast();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [config, setConfig] = useState<InsightFilters>(DEFAULT_FILTERS);
  const createReport = useCreateReport();
  const updateReport = useUpdateReport();
  const saving = createReport.isPending || updateReport.isPending;
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setName(report?.name ?? '');
    setDescription(report?.description ?? '');
    setConfig({ ...DEFAULT_FILTERS, ...(report?.config ?? initialConfig ?? {}) });
    setTouched(false);
  }, [isOpen, report, initialConfig]);

  const toggleSection = (s: InsightSection) =>
    setConfig((c) => ({
      ...c,
      // keep canonical order so the report always reads top-to-bottom the same way
      sections: c.sections.includes(s) ? c.sections.filter((x) => x !== s) : ALL_SECTIONS.filter((x) => x === s || c.sections.includes(x)),
    }));

  const nameError = touched && name.trim().length < 2 ? 'Give the report a name (at least 2 characters)' : undefined;
  const sectionsError = touched && config.sections.length === 0 ? 'Pick at least one section' : undefined;
  const rangeError = touched && !isQueryable(config) ? 'Pick both a start and end date' : undefined;

  async function handleSave() {
    setTouched(true);
    if (name.trim().length < 2 || !config.sections.length || !isQueryable(config)) return;
    try {
      const payload = {
        name: name.trim(),
        description: description.trim() || null,
        config: {
          datePreset: config.datePreset,
          ...(config.datePreset === 'custom' ? { dateFrom: config.dateFrom, dateTo: config.dateTo } : {}),
          departmentIds: config.departmentIds ?? [],
          priorities: config.priorities ?? [],
          statuses: config.statuses ?? [],
          granularity: config.granularity ?? 'auto',
          sections: config.sections,
        },
      };
      const saved = report ? await updateReport.mutateAsync({ id: report.id, payload }) : await createReport.mutateAsync(payload);
      toast({ type: 'success', message: report ? 'Report updated.' : 'Report saved.' });
      onSaved?.(saved);
      onClose();
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to save report.' });
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={report ? 'Edit report' : 'Build a report'}
      size="xl"
      closeOnBackdrop={!saving}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={handleSave} loading={saving}>{report ? 'Save changes' : 'Save report'}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div className="grid gap-3">
          <Input label="Report name *" placeholder="e.g. Monthly operations review" value={name} onChange={(e) => setName(e.target.value)} error={nameError} maxLength={200} />
        </div>
        <Textarea label="Description" placeholder="What is this report for? Who reads it?" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} />

        <div>
          <h4 className="text-sm font-semibold text-text-primary mb-1">Filters</h4>
          <p className="text-xs text-text-secondary mb-3">
            Relative periods (e.g. “Last 30 days”) roll forward — the report and any share links always show the latest window.
          </p>
          <InsightFiltersBar value={config} onChange={setConfig} departments={departments} showDepartments />
          {rangeError && <p className="text-xs text-error-text mt-2">{rangeError}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-text-primary mb-1">Sections</h4>
            <div className="flex gap-3 [&_button]:bg-transparent [&_button]:border-0 [&_button]:text-primary [&_button]:text-xs [&_button]:cursor-pointer">
              <button type="button" onClick={() => setConfig((c) => ({ ...c, sections: ALL_SECTIONS }))}>Select all</button>
              <button type="button" onClick={() => setConfig((c) => ({ ...c, sections: [] }))}>Clear</button>
            </div>
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,_minmax(240px,_1fr))] gap-2 mt-2">
            {ALL_SECTIONS.map((s) => (
              <label key={s} className={cn('flex gap-2 items-start cursor-pointer p-3 border border-border-default rounded-md transition-colors duration-100 ease-ui hover:border-border-strong', config.sections.includes(s) && 'border-primary bg-primary-subtle')}>
                <Checkbox checked={config.sections.includes(s)} onChange={() => toggleSection(s)} aria-label={SECTION_META[s].label} />
                <span>
                  <span className="block text-sm font-medium text-text-primary">{SECTION_META[s].label}</span>
                  <span className="block text-xs text-text-secondary mt-0.5">{SECTION_META[s].description}</span>
                </span>
              </label>
            ))}
          </div>
          {sectionsError && <p className="text-xs text-error-text mt-2">{sectionsError}</p>}
        </div>
      </div>
    </Modal>
  );
}
