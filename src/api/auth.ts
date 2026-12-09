import { apiPost, apiGet, apiPatch, setAccessToken, clearAccessToken, refreshAccessToken } from '../lib/apiClient';
import type { User } from '../types/index';

/** The refresh token never reaches the page — the API sets it as an HttpOnly cookie. */
export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
}

/**
 * The password was right but an authenticator code is still needed. `setup` means the
 * organisation requires two-step sign-in and this account hasn't set it up yet.
 */
export interface MfaChallenge {
  mfaRequired: true;
  mode: 'verify' | 'setup';
  challengeToken: string;
  expiresIn: number;
}

export type LoginResult = { kind: 'signed-in' } | { kind: 'mfa'; challenge: MfaChallenge };

export interface MfaStatus {
  enabled: boolean;
  /** The organisation requires it for everyone (can't be turned off). */
  required: boolean;
  enabledAt: string | null;
  recoveryCodesLeft: number;
}

export interface MfaSecret {
  /** otpauth:// link the authenticator app reads from the QR code. */
  otpauthUrl: string;
  /** The same key, for typing in by hand. */
  secret: string;
}

export const authApi = {
  login: async (email: string, password: string): Promise<LoginResult> => {
    const res = await apiPost<LoginResponse | MfaChallenge>('/auth/login', { email, password });
    if ('mfaRequired' in res && res.mfaRequired) return { kind: 'mfa', challenge: res };
    const tokens = res as LoginResponse;
    setAccessToken(tokens.accessToken, tokens.expiresIn);
    return { kind: 'signed-in' };
  },

  /** Sign-in step for organisations that require MFA: a new secret to scan. */
  startChallengeSetup: (challengeToken: string): Promise<MfaSecret> =>
    apiPost<MfaSecret>('/auth/mfa/challenge/setup', { challengeToken }),

  /**
   * Finishes a held sign-in with an authenticator or recovery code. Starts the session
   * (access token in memory, refresh cookie from the API). Recovery codes come back when
   * this step also set MFA up.
   */
  completeChallenge: async (
    challengeToken: string,
    code: string,
  ): Promise<{ recoveryCodes?: string[]; usedRecoveryCode?: boolean }> => {
    const res = await apiPost<LoginResponse & { recoveryCodes?: string[]; usedRecoveryCode?: boolean }>(
      '/auth/mfa/challenge/verify',
      { challengeToken, code },
    );
    setAccessToken(res.accessToken, res.expiresIn);
    return { recoveryCodes: res.recoveryCodes, usedRecoveryCode: res.usedRecoveryCode };
  },

  mfaStatus: (): Promise<MfaStatus> => apiGet<MfaStatus>('/auth/mfa'),
  startMfaSetup: (): Promise<MfaSecret> => apiPost<MfaSecret>('/auth/mfa/setup'),
  enableMfa: (code: string): Promise<{ recoveryCodes: string[] }> => apiPost('/auth/mfa/enable', { code }),
  disableMfa: async (code: string): Promise<void> => {
    await apiPost('/auth/mfa/disable', { code });
  },
  regenerateRecoveryCodes: (code: string): Promise<{ recoveryCodes: string[] }> =>
    apiPost('/auth/mfa/recovery-codes', { code }),
  /** Root admin: remove a user's authenticator (lost phone). Also signs them out everywhere. */
  resetUserMfa: async (userId: string): Promise<void> => {
    await apiPost(`/auth/mfa/reset/${userId}`);
  },

  /** Restores a session after a reload from the refresh cookie; false if there is none. */
  restoreSession: async (): Promise<boolean> => {
    try {
      await refreshAccessToken();
      return true;
    } catch {
      return false;
    }
  },

  me: async (): Promise<User> => {
    return apiGet<User>('/auth/me');
  },

  logout: async (): Promise<void> => {
    await apiPost('/auth/logout').catch(() => {});
    clearAccessToken();
  },

  setPassword: async (newPassword: string): Promise<void> => {
    await apiPatch('/auth/set-password', { newPassword });
  },

  firstLoginComplete: async (): Promise<void> => {
    await apiPatch('/auth/first-login-complete');
  },

  forgotPassword: async (email: string): Promise<{ message: string }> => {
    return apiPost<{ message: string }>('/auth/forgot-password', { email });
  },

  resetPassword: async (email: string, otp: string, newPassword: string): Promise<{ message: string }> => {
    return apiPost<{ message: string }>('/auth/reset-password', { email, otp, newPassword });
  },
};
