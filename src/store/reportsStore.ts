import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { InsightFilters } from '../services/insightsTypes';

export interface StoredReport {
  id: string;
  name: string;
  description: string | null;
  config: InsightFilters;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoredShare {
  id: string;
  reportId: string;
  token: string;
  label: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  viewCount: number;
  lastViewedAt: string | null;
  createdBy: string;
  createdAt: string;
}

/**
 * Mock report library + share links, persisted to localStorage. Because there's no server,
 * a share link only opens in a browser that has this data (i.e. the same browser/profile).
 */
interface ReportsStore {
  reports: StoredReport[];
  shares: StoredShare[];
  set: (fn: (s: { reports: StoredReport[]; shares: StoredShare[] }) => Partial<{ reports: StoredReport[]; shares: StoredShare[] }>) => void;
}

const now = new Date().toISOString();
const SEED: StoredReport[] = [
  {
    id: 'rpt-seed-1',
    name: 'Monthly operations review',
    description: 'Volume, SLA and backlog across every department — for the monthly leadership meeting.',
    config: { datePreset: 'last_month', granularity: 'auto', sections: ['kpis', 'trend', 'departments', 'priority', 'backlog', 'breaches'] },
    ownerId: 'u13',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'rpt-seed-2',
    name: 'Technology team performance',
    description: 'How the Technology department is resolving tickets.',
    config: { datePreset: 'last_90_days', granularity: 'week', departmentIds: ['tech'], sections: ['kpis', 'trend', 'agents', 'requestTypes', 'heatmap'] },
    ownerId: 'u13',
    createdAt: now,
    updatedAt: now,
  },
];

export const useReportsStore = create<ReportsStore>()(
  persist(
    (set) => ({
      reports: SEED,
      shares: [],
      set: (fn) => set((s) => fn(s)),
    }),
    { name: 'flowdesk:mock-reports', partialize: (s) => ({ reports: s.reports, shares: s.shares }) },
  ),
);
