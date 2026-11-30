import type { DatePreset, Granularity, InsightFilters, InsightSection } from '@/services/insights';
import { INSIGHT_SECTIONS } from '@/services/insights';
import { DEFAULT_FILTERS } from './constants';

const list = (v: string | null) => (v ? v.split(',').filter(Boolean) : undefined);

/** Dashboard filters live in the URL so a view can be bookmarked or pasted to a colleague. */
export function filtersFromSearch(sp: URLSearchParams): InsightFilters {
  const sections = list(sp.get('sections'))?.filter((s): s is InsightSection =>
    (INSIGHT_SECTIONS as readonly string[]).includes(s),
  );
  return {
    datePreset: (sp.get('preset') as DatePreset) || DEFAULT_FILTERS.datePreset,
    dateFrom: sp.get('from') ?? undefined,
    dateTo: sp.get('to') ?? undefined,
    departmentIds: list(sp.get('depts')),
    priorities: list(sp.get('pri')),
    statuses: list(sp.get('st')),
    granularity: (sp.get('g') as Granularity) || 'auto',
    sections: sections?.length ? sections : DEFAULT_FILTERS.sections,
  };
}

export function filtersToSearch(f: InsightFilters): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.datePreset !== DEFAULT_FILTERS.datePreset) sp.set('preset', f.datePreset);
  if (f.datePreset === 'custom') {
    if (f.dateFrom) sp.set('from', f.dateFrom);
    if (f.dateTo) sp.set('to', f.dateTo);
  }
  if (f.departmentIds?.length) sp.set('depts', f.departmentIds.join(','));
  if (f.priorities?.length) sp.set('pri', f.priorities.join(','));
  if (f.statuses?.length) sp.set('st', f.statuses.join(','));
  if (f.granularity && f.granularity !== 'auto') sp.set('g', f.granularity);
  return sp;
}

/** A custom range is only queryable once both ends are set. */
export function isQueryable(f: InsightFilters): boolean {
  return f.datePreset !== 'custom' || Boolean(f.dateFrom && f.dateTo);
}
