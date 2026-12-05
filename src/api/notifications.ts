import { apiGet, apiPatch, apiDelete, ensureAccessToken } from '../lib/apiClient';
import type { Notification } from '../types/index';
import type { PaginatedResponse } from './tickets';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

export const notificationsApi = {
  list: async (params?: {
    type?: string;
    isRead?: boolean;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<Notification> & { unreadCount: number }> => {
    return apiGet<PaginatedResponse<Notification> & { unreadCount: number }>('/notifications', { params });
  },

  markRead: async (id: string): Promise<void> => {
    await apiPatch(`/notifications/${id}/read`);
  },

  markAllRead: async (): Promise<void> => {
    await apiPatch('/notifications/read-all');
  },

  remove: async (id: string): Promise<void> => {
    await apiDelete(`/notifications/${id}`);
  },

  /** Live stream; EventSource can't send headers, so a fresh access token goes in the query. */
  createSSEConnection: async (): Promise<EventSource | null> => {
    const token = await ensureAccessToken();
    if (!token) return null;
    return new EventSource(`${BASE_URL}/notifications/stream?access_token=${encodeURIComponent(token)}`);
  },
};
