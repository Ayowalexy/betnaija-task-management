import { apiClient, apiGet, apiPost, apiPatch, apiDelete, unwrap } from '../lib/apiClient';
import type { Ticket, TicketFilters, TicketPriority } from '../types/index';

/** One spreadsheet row per ticket (GET /tickets/export, GET /analytics/tickets). Dates are ISO. */
export interface TicketExportRow {
  id: string;
  title: string;
  status: string;
  priority: TicketPriority;
  priorityConfirmed: boolean;
  departmentName: string | null;
  requestTypeName: string | null;
  requestorName: string | null;
  requestorEmail: string | null;
  assigneeName: string | null;
  slaStatus: string | null;
  createdAt: string;
  slaResponseDeadline: string | null;
  slaResolutionDeadline: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  tags: string[];
}

export interface TicketExport {
  rows: TicketExportRow[];
  total: number;
  truncated: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateTicketPayload {
  title: string;
  description: string;
  departmentId: string;
  requestTypeId: string; // a department request-type UUID, or the literal string "other"
  customRequestTypeName?: string; // required (min 3 chars) when requestTypeId is "other"
  tags?: string[];
  linkedTicketIds?: string[];
  files?: File[];
}

export interface CreateCommentPayload {
  content: string;
  replyToId?: string | null;
  files?: File[];
}

/** The list's filters as query parameters (shared by the paged list and the export). */
function listParams(filters: Partial<TicketFilters> & { requestorId?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' }): Record<string, unknown> {
  const params: Record<string, unknown> = {};
  if (filters.search) params.search = filters.search;
  if (filters.statuses?.length) params.statuses = filters.statuses.join(',');
  if (filters.priorities?.length) params.priorities = filters.priorities.join(',');
  if (filters.departmentIds?.length) params.departmentIds = filters.departmentIds.join(',');
  if (filters.assigneeId) params.assigneeId = filters.assigneeId;
  if (filters.dateFrom) params.dateFrom = filters.dateFrom;
  if (filters.dateTo) params.dateTo = filters.dateTo;
  if (filters.slaBreachedFrom) params.slaBreachedFrom = filters.slaBreachedFrom;
  if (filters.slaBreachedTo) params.slaBreachedTo = filters.slaBreachedTo;
  if (filters.requestorId) params.requestorId = filters.requestorId;
  if (filters.sortBy) params.sortBy = filters.sortBy;
  if (filters.sortOrder) params.sortOrder = filters.sortOrder;
  return params;
}

export const ticketsApi = {
  list: async (
    filters: Partial<TicketFilters> & { page?: number; limit?: number; requestorId?: string; sortBy?: string; sortOrder?: 'asc' | 'desc' },
  ): Promise<PaginatedResponse<Ticket>> => {
    const params = { page: filters.page ?? 1, limit: filters.limit ?? 25, ...listParams(filters) };
    return apiGet<PaginatedResponse<Ticket>>('/tickets', { params });
  },

  get: async (id: string): Promise<Ticket> => {
    return apiGet<Ticket>(`/tickets/${id}`);
  },

  create: async (payload: CreateTicketPayload): Promise<Ticket> => {
    const form = new FormData();
    form.append('title', payload.title);
    form.append('description', payload.description);
    form.append('departmentId', payload.departmentId);
    form.append('requestTypeId', payload.requestTypeId);
    if (payload.customRequestTypeName) form.append('customRequestTypeName', payload.customRequestTypeName);
    (payload.tags ?? []).forEach((tag, i) => form.append(`tags[${i}]`, tag));
    (payload.linkedTicketIds ?? []).forEach((id, i) => form.append(`linkedTicketIds[${i}]`, id));
    (payload.files ?? []).forEach((f) => form.append('files[]', f));
    const res = await apiClient.post('/tickets', form, { headers: { 'Content-Type': undefined } });
    return unwrap<Ticket>(res.data);
  },

  /** Root admin / the ticket's department head: set a custom request's priority, or raise it. */
  setPriority: async (id: string, priority: TicketPriority): Promise<Ticket> => {
    return apiPatch<Ticket>(`/tickets/${id}/priority`, { priority });
  },

  /** Every ticket matching the list filters (not just one page), as spreadsheet rows. Root admin. */
  exportAll: async (filters: Partial<TicketFilters> & { sortBy?: string; sortOrder?: 'asc' | 'desc' }): Promise<TicketExport> => {
    return apiGet<TicketExport>('/tickets/export', { params: listParams(filters) });
  },

  update: async (id: string, updates: { title?: string; description?: string; tags?: string[]; linkedTicketIds?: string[] }): Promise<Ticket> => {
    return apiPatch<Ticket>(`/tickets/${id}`, updates);
  },

  link: async (id: string, linkedTicketId: string): Promise<void> => {
    await apiPost(`/tickets/${id}/links`, { linkedTicketId });
  },

  unlink: async (id: string, linkedTicketId: string): Promise<void> => {
    await apiDelete(`/tickets/${id}/links/${linkedTicketId}`);
  },

  assign: async (id: string, assigneeId: string): Promise<Ticket> => {
    return apiPatch<Ticket>(`/tickets/${id}/assign`, { assigneeId });
  },

  transfer: async (id: string, toDepartmentId: string, note: string): Promise<Ticket> => {
    return apiPatch<Ticket>(`/tickets/${id}/transfer`, { toDepartmentId, note });
  },

  escalate: async (id: string, note: string): Promise<Ticket> => {
    return apiPatch<Ticket>(`/tickets/${id}/escalate`, { note });
  },

  resolve: async (id: string, resolutionNote: string): Promise<Ticket> => {
    return apiPatch<Ticket>(`/tickets/${id}/resolve`, { resolutionNote });
  },

  close: async (id: string): Promise<Ticket> => {
    return apiPatch<Ticket>(`/tickets/${id}/close`);
  },

  /** Simple moves between open / in progress / pending (other statuses have their own action). */
  changeStatus: async (id: string, status: 'open' | 'in_progress' | 'pending'): Promise<Ticket> => {
    return apiPatch<Ticket>(`/tickets/${id}/status`, { status });
  },

  reject: async (id: string, note: string): Promise<Ticket> => {
    return apiPatch<Ticket>(`/tickets/${id}/reject`, { note });
  },

  addComment: async (ticketId: string, payload: CreateCommentPayload) => {
    const form = new FormData();
    form.append('content', payload.content);
    if (payload.replyToId) form.append('replyToId', payload.replyToId);
    (payload.files ?? []).forEach((f) => form.append('files[]', f));
    const res = await apiClient.post(`/tickets/${ticketId}/comments`, form, {
      headers: { 'Content-Type': undefined },
    });
    return unwrap(res.data);
  },

  updateComment: async (ticketId: string, commentId: string, content: string) => {
    return apiPatch(`/tickets/${ticketId}/comments/${commentId}`, { content });
  },

  deleteComment: async (ticketId: string, commentId: string): Promise<void> => {
    await apiDelete(`/tickets/${ticketId}/comments/${commentId}`);
  },

  toggleReaction: async (ticketId: string, commentId: string, emoji: string) => {
    return apiPost(`/tickets/${ticketId}/comments/${commentId}/reactions`, { emoji });
  },

  // The live conversation itself now lives in Stream Chat (real-time delivery, reactions,
  // attachments) — these two remain the only backend touchpoints for it: getting/creating
  // access to the ticket's chat channel, and recording an activity-feed entry for it.
  getChatAccess: async (ticketId: string): Promise<{ channelId: string }> => {
    return apiGet<{ channelId: string }>(`/tickets/${ticketId}/chat-access`);
  },

  /** A message event in the ticket's Stream conversation; 'commented' notifies the other participants. */
  logChatEvent: async (ticketId: string, event: 'commented' | 'edited' | 'deleted', preview?: string): Promise<void> => {
    await apiPost(`/tickets/${ticketId}/chat-log`, { event, preview: preview?.slice(0, 500) });
  },

  /** Latest comments / activity entries on tickets the caller can see (dashboards). */
  activity: async (limit = 5): Promise<TicketActivity[]> => apiGet<TicketActivity[]>('/tickets/activity', { params: { limit } }),
};

export interface TicketActivity {
  id: string;
  ticketId: string;
  ticketTitle: string;
  content: string;
  isActivityEntry: boolean;
  activityText: string | null;
  authorName: string | null;
  createdAt: string;
}
