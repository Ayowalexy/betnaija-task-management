/** MOCK audit-log service — same surface as the real one on feat/reports-audit-admin. */
import { getAllAuditEntries } from '@/store/auditStore';
import type { AuditFacets, AuditFilters, AuditLogEntry } from './auditTypes';
import { mockDelay, paginate } from './common';
import type { PaginatedResponse } from './common';

export * from './auditTypes';

export const auditApi = {
  list: (filters: AuditFilters, _signal?: AbortSignal): Promise<PaginatedResponse<AuditLogEntry>> => {
    const q = filters.search?.toLowerCase().trim();
    const to = filters.dateTo ? `${filters.dateTo}T23:59:59.999Z` : null;
    const rows = getAllAuditEntries().filter((e) =>
      (!q || [e.actorName, e.actorEmail, e.action, e.path, e.entityId].some((v) => v?.toLowerCase().includes(q))) &&
      (!filters.actorId || e.actorId === filters.actorId) &&
      (!filters.departmentId || e.departmentId === filters.departmentId) &&
      (!filters.actorRole || e.actorRole === filters.actorRole) &&
      (!filters.entityType || e.entityType === filters.entityType) &&
      (!filters.action || e.action === filters.action) &&
      (!filters.outcome || e.outcome === filters.outcome) &&
      (!filters.dateFrom || e.createdAt >= filters.dateFrom) &&
      (!to || e.createdAt <= to),
    );
    return mockDelay(paginate(rows, filters.page ?? 1, Math.min(500, filters.limit ?? 25)));
  },
  facets: (): Promise<AuditFacets> => {
    const all = getAllAuditEntries();
    const actions = new Map<string, { entityType: string; action: string }>();
    all.forEach((e) => actions.set(`${e.entityType}/${e.action}`, { entityType: e.entityType, action: e.action }));
    return mockDelay({
      entityTypes: [...new Set(all.map((e) => e.entityType))].sort(),
      actions: [...actions.values()].sort((a, b) => `${a.entityType}${a.action}`.localeCompare(`${b.entityType}${b.action}`)),
    });
  },
};
