import axios from 'axios';
import type { InternalAxiosRequestConfig, AxiosRequestConfig } from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';

// ── Access token: memory only ──────────────────────────────────────────────
// The refresh token is an HttpOnly cookie set by the API (scripts can't read it); the short-lived
// access token lives only in this module, so nothing sensitive is ever written to storage. A
// reload gets a fresh access token from the cookie via refreshAccessToken().

let accessToken: string | null = null;
let accessExpiresAt = 0;

// Tokens were kept in localStorage before — remove any left behind.
try {
  ['flowdesk:access_token', 'flowdesk:refresh_token', 'flowdesk:expires_at'].forEach((k) => localStorage.removeItem(k));
} catch {
  /* storage unavailable */
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string, expiresIn: number): void {
  accessToken = token;
  accessExpiresAt = Date.now() + expiresIn * 1000;
}

export function clearAccessToken(): void {
  accessToken = null;
  accessExpiresAt = 0;
}

let refreshInFlight: Promise<string> | null = null;

/**
 * New access token from the refresh cookie. Concurrent callers share one request; rejects when
 * there is no valid session (never signed in, signed out, expired or revoked).
 */
export function refreshAccessToken(): Promise<string> {
  refreshInFlight ??= axios
    .post(`${BASE_URL}/auth/refresh`, undefined, { withCredentials: true })
    .then((res) => {
      const t = unwrap<{ accessToken: string; expiresIn: number }>(res.data);
      setAccessToken(t.accessToken, t.expiresIn);
      return t.accessToken;
    })
    .catch((err) => {
      clearAccessToken();
      throw err;
    })
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

/** A usable access token, refreshed first if it expires within 30 seconds. */
export async function ensureAccessToken(): Promise<string | null> {
  if (accessToken && Date.now() < accessExpiresAt - 30_000) return accessToken;
  if (!accessToken) return null; // signed out — don't try to refresh behind the user's back
  return refreshAccessToken().catch(() => null);
}

// Unwrap the NestJS TransformInterceptor envelope.
// Paginated:  { data: T[], total, page, limit, meta } → { data: T[], total, page, limit }
// Regular:    { data: T, meta }                       → T
export function unwrap<T>(resData: unknown): T {
  if (resData === null || typeof resData !== 'object') return resData as T;
  const body = resData as Record<string, unknown>;

  if ('meta' in body) {
    const { meta: _meta, ...rest } = body;
    // Paginated: interceptor spread { data, total, page, limit } + meta at same level
    if ('total' in body) return rest as unknown as T;
    // Regular: interceptor wrapped as { data: payload, meta }
    return rest.data as T;
  }

  // Fallback for { data, statusCode, message } shape
  if ('data' in body && 'statusCode' in body) return body.data as T;

  return resData as T;
}

export const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  // Sends the refresh cookie to /auth/* (it is path-scoped, so other calls never carry it).
  withCredentials: true,
});

const isAuthEndpoint = (url: string) => /\/auth\/(login|refresh|logout)$/.test(url);

// Attach a fresh Bearer token on each request (refreshing proactively just before expiry).
apiClient.interceptors.request.use(async (config: InternalAxiosRequestConfig) => {
  if (isAuthEndpoint(config.url ?? '')) return config;
  const token = await ensureAccessToken();
  if (token) {
    config.headers = config.headers ?? {};
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

/** Ends the client session, telling the app why (the login page explains it). */
function endSession(reason: 'disabled' | 'revoked' | 'expired'): void {
  clearAccessToken();
  window.dispatchEvent(new CustomEvent('flowdesk:session-expired', { detail: reason }));
}

function reasonFor(err: unknown): 'disabled' | 'revoked' | 'expired' {
  const msg = axios.isAxiosError(err) ? (err.response?.data as { message?: unknown } | undefined)?.message : undefined;
  return msg === 'ACCOUNT_DISABLED' ? 'disabled' : msg === 'SESSION_REVOKED' ? 'revoked' : 'expired';
}

// On 401: a disabled account or a session signed out elsewhere ends the session; an expired
// access token is refreshed once from the cookie and the request retried.
apiClient.interceptors.response.use(
  (res) => res,
  async (err) => {
    const originalRequest = err.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (!originalRequest || err.response?.status !== 401 || originalRequest._retry || isAuthEndpoint(originalRequest.url ?? '')) {
      return Promise.reject(err);
    }

    const reason = reasonFor(err);
    if (reason !== 'expired' || !accessToken) {
      endSession(reason);
      return Promise.reject(err);
    }

    originalRequest._retry = true;
    try {
      const token = await refreshAccessToken();
      originalRequest.headers = originalRequest.headers ?? {};
      originalRequest.headers['Authorization'] = `Bearer ${token}`;
      return apiClient(originalRequest);
    } catch (refreshErr) {
      endSession(reasonFor(refreshErr) === 'revoked' ? 'revoked' : 'expired');
      return Promise.reject(err);
    }
  },
);

// Surface the backend's actual error message on err.message, instead of axios's generic
// "Request failed with status code 4xx/5xx" — every catch block that does
// `err instanceof Error ? err.message : ...` picks this up automatically.
// Mutates the AxiosError in place (rather than replacing it) so callers that still read
// err.response directly (e.g. LoginPage's ACCOUNT_SETUP_REQUIRED check) keep working.
apiClient.interceptors.response.use(
  (res) => res,
  (err) => {
    if (axios.isAxiosError(err)) {
      const data = err.response?.data as { message?: string | string[] } | undefined;
      const backendMessage = Array.isArray(data?.message)
        ? data.message.join(', ')
        : data?.message;
      if (backendMessage) {
        err.message = backendMessage;
      } else if (!err.response) {
        err.message = 'Network error — please check your connection and try again.';
      }
    }
    return Promise.reject(err);
  },
);

// ── Typed request helpers (auto-unwrap NestJS envelope) ───────────────────

export async function apiGet<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const res = await apiClient.get(url, config);
  return unwrap<T>(res.data);
}

export async function apiPost<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const res = await apiClient.post(url, body, config);
  return unwrap<T>(res.data);
}

export async function apiPatch<T>(url: string, body?: unknown, config?: AxiosRequestConfig): Promise<T> {
  const res = await apiClient.patch(url, body, config);
  return unwrap<T>(res.data);
}

export async function apiDelete<T = void>(url: string, config?: AxiosRequestConfig): Promise<T> {
  const res = await apiClient.delete(url, config);
  return unwrap<T>(res.data);
}
