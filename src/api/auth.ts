import { apiPost, apiGet, apiPatch, setAccessToken, clearAccessToken, refreshAccessToken } from '../lib/apiClient';
import type { User } from '../types/index';

/** The refresh token never reaches the page — the API sets it as an HttpOnly cookie. */
export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
}

export const authApi = {
  login: async (email: string, password: string): Promise<LoginResponse> => {
    const tokens = await apiPost<LoginResponse>('/auth/login', { email, password });
    setAccessToken(tokens.accessToken, tokens.expiresIn);
    return tokens;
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
