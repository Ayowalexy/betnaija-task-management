import { apiGet } from '../lib/apiClient';
import type { PaginatedResponse } from './tickets';

export interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  departmentId: string | null;
  departmentName: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  method: string;
  path: string;
  statusCode: number;
  outcome: 'success' | 'failure';
  errorMessage: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: { body?: Record<string, unknown>; params?: Record<string, string>; files?: string[] } & Record<string, unknown> | null;
  createdAt: string;
}

export interface AuditFilters {
  search?: string;
  actorId?: string;
  departmentId?: string;
  actorRole?: string;
  entityType?: string;
  action?: string;
  outcome?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface AuditFacets {
  entityTypes: string[];
  actions: { entityType: string; action: string }[];
}

export const auditApi = {
  list: (filters: AuditFilters, signal?: AbortSignal) => {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined));
    return apiGet<PaginatedResponse<AuditLogEntry>>('/audit-logs', { params, signal });
  },
  facets: () => apiGet<AuditFacets>('/audit-logs/facets'),
};
