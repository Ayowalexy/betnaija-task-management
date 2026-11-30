import axios from 'axios';
import { apiGet, apiPost, apiPatch, apiDelete, unwrap } from '../lib/apiClient';
import type { InsightFilters, InsightsData } from './insights';

export interface SavedReport {
  id: string;
  name: string;
  description: string | null;
  config: InsightFilters;
  ownerId: string;
  ownerName: string | null;
  activeShareCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReportShare {
  id: string;
  reportId: string;
  token: string;
  label: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  viewCount: number;
  lastViewedAt: string | null;
  createdAt: string;
  status: 'active' | 'expired' | 'revoked';
}

export interface ReportPayload {
  name: string;
  description?: string | null;
  config: InsightFilters;
}

export interface SharedReportView {
  report: {
    id: string;
    name: string;
    description: string | null;
    config: InsightFilters;
    ownerName: string | null;
    updatedAt: string;
  };
  share: { label: string | null; expiresAt: string | null };
  data: InsightsData;
}

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

export function shareUrl(token: string): string {
  return `${window.location.origin}/shared/reports/${token}`;
}

export const reportsApi = {
  list: () => apiGet<SavedReport[]>('/reports'),
  get: (id: string) => apiGet<SavedReport>(`/reports/${id}`),
  create: (payload: ReportPayload) => apiPost<SavedReport>('/reports', payload),
  update: (id: string, payload: Partial<ReportPayload>) => apiPatch<SavedReport>(`/reports/${id}`, payload),
  remove: (id: string) => apiDelete(`/reports/${id}`),

  listShares: (id: string) => apiGet<ReportShare[]>(`/reports/${id}/shares`),
  createShare: (id: string, payload: { label?: string | null; expiresAt?: string | null }) =>
    apiPost<ReportShare>(`/reports/${id}/shares`, payload),
  revokeShare: (id: string, shareId: string) => apiDelete<ReportShare>(`/reports/${id}/shares/${shareId}`),

  /**
   * Public view — deliberately bypasses the authenticated client so a signed-in viewer's
   * token is never sent and a 401 never triggers the refresh/logout flow.
   */
  viewShared: async (token: string): Promise<SharedReportView> => {
    const res = await axios.get(`${BASE_URL}/public/reports/${encodeURIComponent(token)}`);
    return unwrap<SharedReportView>(res.data);
  },
};
