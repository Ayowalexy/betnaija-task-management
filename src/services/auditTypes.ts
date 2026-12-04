// Mirrors the backend audit-log API shapes on feat/reports-audit-admin.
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

