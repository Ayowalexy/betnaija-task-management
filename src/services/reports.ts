/**
 * MOCK reports service — same surface as the real one on feat/reports-audit-admin, backed by
 * the localStorage report store. Share links work in the browser that created them.
 */
import { useAuthStore } from '@/store/authStore';
import { useReportsStore } from '@/store/reportsStore';
import type { StoredReport, StoredShare } from '@/store/reportsStore';
import { useUserStore } from '@/store/userStore';
import { recordAudit } from '@/store/auditStore';
import { computeInsights } from './insights';
import type { InsightFilters, InsightsData } from './insightsTypes';
import { INSIGHT_SECTIONS } from './insightsTypes';
import { mockDelay } from './common';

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


export class ShareLinkError extends Error {
  readonly status: 404 | 410;
  constructor(message: string, status: 404 | 410) {
    super(message);
    this.status = status;
  }
}

export function shareUrl(token: string): string {
  return `${window.location.origin}/shared/reports/${token}`;
}

const store = () => useReportsStore.getState();
const me = () => useAuthStore.getState().currentUser;
const ownerName = (id: string) => useUserStore.getState().users.find((u) => u.id === id)?.name ?? null;

function shareStatus(s: StoredShare): ReportShare['status'] {
  if (s.revokedAt) return 'revoked';
  if (s.expiresAt && new Date(s.expiresAt).getTime() <= Date.now()) return 'expired';
  return 'active';
}

const toShare = (s: StoredShare): ReportShare => ({
  id: s.id, reportId: s.reportId, token: s.token, label: s.label, expiresAt: s.expiresAt,
  revokedAt: s.revokedAt, viewCount: s.viewCount, lastViewedAt: s.lastViewedAt, createdAt: s.createdAt, status: shareStatus(s),
});

const toReport = (r: StoredReport): SavedReport => ({
  ...r,
  // Drop sections that no longer exist (e.g. Payments) from reports saved earlier.
  config: { ...r.config, sections: r.config.sections.filter((x) => (INSIGHT_SECTIONS as readonly string[]).includes(x)) },
  ownerName: ownerName(r.ownerId),
  activeShareCount: store().shares.filter((s) => s.reportId === r.id && shareStatus(s) === 'active').length,
});

function findReport(id: string, forWrite: boolean): StoredReport {
  const r = store().reports.find((x) => x.id === id);
  if (!r) throw new Error('Report not found');
  const user = me();
  if (forWrite && r.ownerId !== user?.id) throw new Error('Only the report owner can change it.');
  return r;
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export const reportsApi = {
  list: () => mockDelay([...store().reports].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(toReport)),

  get: async (id: string) => mockDelay(toReport(findReport(id, false))),

  create: async (payload: ReportPayload) => {
    const ts = new Date().toISOString();
    const r: StoredReport = { id: `rpt-${Date.now().toString(36)}`, name: payload.name, description: payload.description ?? null, config: payload.config, ownerId: me()?.id ?? 'unknown', createdAt: ts, updatedAt: ts };
    store().set((s) => ({ reports: [r, ...s.reports] }));
    recordAudit({ action: 'create', entityType: 'report', entityId: r.id, body: { name: r.name } });
    return mockDelay(toReport(r));
  },

  update: async (id: string, payload: Partial<ReportPayload>) => {
    findReport(id, true);
    store().set((s) => ({
      reports: s.reports.map((r) => (r.id === id ? { ...r, ...payload, description: payload.description ?? r.description, updatedAt: new Date().toISOString() } : r)),
    }));
    recordAudit({ action: 'update', entityType: 'report', entityId: id, body: { name: payload.name } });
    return mockDelay(toReport(findReport(id, false)));
  },

  remove: async (id: string) => {
    findReport(id, true);
    store().set((s) => ({ reports: s.reports.filter((r) => r.id !== id), shares: s.shares.filter((x) => x.reportId !== id) }));
    recordAudit({ action: 'delete', entityType: 'report', entityId: id });
    return mockDelay(undefined);
  },

  listShares: async (id: string) => {
    findReport(id, false);
    return mockDelay(store().shares.filter((s) => s.reportId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(toShare));
  },

  createShare: async (id: string, payload: { label?: string | null; expiresAt?: string | null }) => {
    findReport(id, true);
    if (payload.expiresAt && new Date(payload.expiresAt).getTime() <= Date.now()) throw new Error('Expiry must be in the future.');
    const share: StoredShare = {
      id: `shr-${Date.now().toString(36)}`, reportId: id, token: randomToken(), label: payload.label ?? null,
      expiresAt: payload.expiresAt ?? null, revokedAt: null, viewCount: 0, lastViewedAt: null,
      createdBy: me()?.id ?? 'unknown', createdAt: new Date().toISOString(),
    };
    store().set((s) => ({ shares: [share, ...s.shares] }));
    recordAudit({ action: 'share.create', entityType: 'report', entityId: id, body: { label: share.label, expiresAt: share.expiresAt } });
    return mockDelay(toShare(share));
  },

  revokeShare: async (id: string, shareId: string) => {
    findReport(id, true);
    const ts = new Date().toISOString();
    store().set((s) => ({ shares: s.shares.map((x) => (x.id === shareId && !x.revokedAt ? { ...x, revokedAt: ts } : x)) }));
    recordAudit({ action: 'share.delete', entityType: 'report', entityId: id, body: { shareId } });
    return mockDelay(toShare(store().shares.find((x) => x.id === shareId)!));
  },

  /** Public view by token — no session needed. */
  viewShared: async (token: string): Promise<SharedReportView> => {
    await mockDelay(null, 300);
    // Another tab may have created/revoked links since this one loaded.
    await useReportsStore.persist.rehydrate();
    const share = store().shares.find((s) => s.token === token);
    if (!share || share.revokedAt) throw new ShareLinkError('This report link is invalid or has been revoked.', 404);
    if (share.expiresAt && new Date(share.expiresAt).getTime() <= Date.now()) throw new ShareLinkError('This report link has expired.', 410);
    const report = store().reports.find((r) => r.id === share.reportId);
    if (!report) throw new ShareLinkError('This report link is invalid or has been revoked.', 404);
    store().set((s) => ({ shares: s.shares.map((x) => (x.id === share.id ? { ...x, viewCount: x.viewCount + 1, lastViewedAt: new Date().toISOString() } : x)) }));
    recordAudit({ action: 'share.view', entityType: 'report', entityId: report.id, actor: null, body: { shareId: share.id, label: share.label } });
    return {
      report: { id: report.id, name: report.name, description: report.description, config: report.config, ownerName: ownerName(report.ownerId), updatedAt: report.updatedAt },
      share: { label: share.label, expiresAt: share.expiresAt },
      data: computeInsights(report.config),
    };
  },
};
