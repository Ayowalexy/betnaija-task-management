import { apiDelete, apiGet, apiPatch } from '../lib/apiClient';
import type { User } from '../types/index';

export interface UpdateProfilePayload {
  name?: string;
  avatarColor?: string;
  phoneNumber?: string | null;
  notificationPrefs?: {
    email?: boolean;
    teams?: boolean;
    whatsapp?: boolean;
    sms?: boolean;
  };
}

/** Exact counts for the profile header. Analysts get report counts; everyone else ticket counts. */
export interface ProfileStats {
  ticketsRaised?: number;
  assignedOpen?: number;
  resolvedByMe?: number;
  utilityRequests?: number;
  savedReports?: number;
  activeShareLinks?: number;
}

/** A device/browser the user is signed in on (GET /profile/sessions). */
export interface ProfileSession {
  id: string;
  isCurrent: boolean;
  browser: string;
  os: string;
  deviceType: 'desktop' | 'mobile' | 'tablet' | 'unknown';
  ipAddress: string | null;
  signedInAt: string;
  lastActiveAt: string;
}

export const profileApi = {
  get: async (): Promise<User> => {
    return apiGet<User>('/profile');
  },

  update: async (payload: UpdateProfilePayload): Promise<User> => {
    return apiPatch<User>('/profile', payload);
  },

  stats: async (): Promise<ProfileStats> => {
    return apiGet<ProfileStats>('/profile/stats');
  },

  sessions: async (): Promise<ProfileSession[]> => {
    return apiGet<ProfileSession[]>('/profile/sessions');
  },

  /** Signs out one other device. The current session uses the normal logout instead. */
  revokeSession: async (id: string): Promise<void> => {
    await apiDelete(`/profile/sessions/${id}`);
  },

  /** Signs out every device except this one; returns how many sessions ended. */
  revokeOtherSessions: async (): Promise<{ revoked: number }> => {
    return apiDelete<{ revoked: number }>('/profile/sessions');
  },

  changePassword: async (currentPassword: string, newPassword: string): Promise<{ message: string }> => {
    return apiPatch<{ message: string }>('/profile/password', { currentPassword, newPassword });
  },
};
