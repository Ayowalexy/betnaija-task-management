import type { SavedReport } from '@/services/reports';
import { DATE_PRESET_OPTIONS } from './constants';

export function periodLabel(r: Pick<SavedReport, 'config'>): string {
  if (r.config.datePreset === 'custom') return `${r.config.dateFrom} → ${r.config.dateTo}`;
  return DATE_PRESET_OPTIONS.find((o) => o.value === r.config.datePreset)?.label ?? r.config.datePreset;
}
