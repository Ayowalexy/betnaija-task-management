import { create } from 'zustand';

/**
 * Mock "Where you're signed in" sessions (the API build lists real sessions from
 * GET /profile/sessions). Each user gets this browser as the current session plus a few
 * plausible other devices; signing them out removes them for the rest of the tab's life.
 */
export interface ProfileSession {
  id: string;
  deviceType: 'desktop' | 'mobile' | 'tablet';
  browser: string;
  os: string;
  ipAddress: string | null;
  signedInAt: string;
  lastActiveAt: string;
  isCurrent: boolean;
}

const HOUR = 3600_000;

function thisBrowser(): Pick<ProfileSession, 'browser' | 'os' | 'deviceType'> {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Unknown browser';
  const os = /iPad/.test(ua) ? 'iPadOS' : /iPhone/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Unknown OS';
  const deviceType = /iPad|Tablet/.test(ua) ? 'tablet' : /Mobi|iPhone|Android/.test(ua) ? 'mobile' : 'desktop';
  return { browser, os, deviceType };
}

/** Other devices, stable per user (the choice and timing come from the user id). */
function otherDevices(userId: string, now: number): ProfileSession[] {
  const n = [...userId].reduce((s, c) => s + c.charCodeAt(0), 0);
  const pool: Omit<ProfileSession, 'id' | 'signedInAt' | 'lastActiveAt' | 'isCurrent'>[] = [
    { deviceType: 'mobile', browser: 'Safari', os: 'iOS', ipAddress: '102.89.34.117' },
    { deviceType: 'desktop', browser: 'Chrome', os: 'Windows', ipAddress: '197.210.53.8' },
    { deviceType: 'mobile', browser: 'Chrome', os: 'Android', ipAddress: '105.112.18.240' },
    { deviceType: 'tablet', browser: 'Safari', os: 'iPadOS', ipAddress: '102.89.40.61' },
    { deviceType: 'desktop', browser: 'Edge', os: 'Windows', ipAddress: '41.58.92.14' },
  ];
  const count = 2 + (n % 2); // two or three other devices
  return Array.from({ length: count }, (_, i) => {
    const d = pool[(n + i * 2) % pool.length];
    const activeHoursAgo = [2, 26, 75][i];
    const signedInHoursAgo = activeHoursAgo + [30, 120, 300][i];
    return {
      ...d,
      id: `sess-${userId}-${i + 1}`,
      signedInAt: new Date(now - signedInHoursAgo * HOUR).toISOString(),
      lastActiveAt: new Date(now - activeHoursAgo * HOUR).toISOString(),
      isCurrent: false,
    };
  });
}

interface SessionStore {
  byUser: Record<string, ProfileSession[]>;
  /** Creates the user's sessions on first use (current one first); call from an effect. */
  ensureSessions: (userId: string) => void;
  revoke: (userId: string, sessionId: string) => void;
  /** Signs out every session except this browser's; returns how many were ended. */
  revokeOthers: (userId: string) => number;
}

export const useSessionStore = create<SessionStore>((set, get) => ({
  byUser: {},
  ensureSessions: (userId) => {
    if (get().byUser[userId]) return;
    const now = Date.now();
    const current: ProfileSession = {
      ...thisBrowser(),
      id: `sess-${userId}-current`,
      ipAddress: '102.89.33.20',
      signedInAt: new Date(now).toISOString(),
      lastActiveAt: new Date(now).toISOString(),
      isCurrent: true,
    };
    set((s) => ({ byUser: { ...s.byUser, [userId]: [current, ...otherDevices(userId, now)] } }));
  },
  revoke: (userId, sessionId) =>
    set((s) => ({ byUser: { ...s.byUser, [userId]: (s.byUser[userId] ?? []).filter((x) => x.id !== sessionId || x.isCurrent) } })),
  revokeOthers: (userId) => {
    const before = get().byUser[userId] ?? [];
    const kept = before.filter((x) => x.isCurrent);
    set((s) => ({ byUser: { ...s.byUser, [userId]: kept } }));
    return before.length - kept.length;
  },
}));
