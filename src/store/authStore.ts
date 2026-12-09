import { create } from 'zustand';
import type { User, Theme } from '@/types/index';
import { authApi } from '@/api/auth';
import type { LoginResult } from '@/api/auth';
import { clearAccessToken } from '@/lib/apiClient';
import { queryClient } from '@/lib/queryClient';
import { connectStreamUser, disconnectStreamUser } from '@/lib/streamChat';

interface AuthStore {
  currentUser: User | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  theme: Theme;

  initialize: () => Promise<void>;
  /** Password step. Signs in, or returns the challenge when an authenticator code is needed. */
  loginWithCredentials: (email: string, password: string) => Promise<LoginResult>;
  /** Loads the user and opens the app once a session token is in place (after the code step). */
  finishSignIn: () => Promise<void>;
  logout: () => Promise<void>;
  setCurrentUser: (user: User) => void;
  /** Patch the signed-in user's own details (profile edits). */
  updateCurrentUser: (patch: Partial<User>) => void;
  setTheme: (theme: Theme) => void;
  /** Why the session ended without the user signing out (shown on the login page). */
  signOutReason: SignOutReason | null;
}

export type SignOutReason = 'disabled' | 'revoked' | 'expired';

function applyThemeToDOM(theme: Theme): void {
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

function readThemeFromStorage(): Theme {
  try {
    const stored = localStorage.getItem('flowdesk:theme');
    if (stored === 'dark' || stored === 'light') return stored;
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // localStorage unavailable
  }
  return 'light';
}

const initialTheme = readThemeFromStorage();
applyThemeToDOM(initialTheme);

export const useAuthStore = create<AuthStore>((set) => ({
  currentUser: null,
  isAuthenticated: false,
  isInitializing: true,
  theme: initialTheme,
  signOutReason: null,

  initialize: async () => {
    // No token survives a reload by design: get a new access token from the refresh cookie.
    const restored = await authApi.restoreSession();
    if (!restored) {
      set({ isInitializing: false });
      return;
    }
    try {
      const user = await authApi.me();
      set({ currentUser: user, isAuthenticated: true, isInitializing: false });
      if (user.role !== 'analyst') void connectStreamUser(user);
    } catch {
      clearAccessToken();
      set({ isInitializing: false });
    }
  },

  loginWithCredentials: async (email: string, password: string): Promise<LoginResult> => {
    const result = await authApi.login(email, password);
    if (result.kind === 'signed-in') await useAuthStore.getState().finishSignIn();
    return result;
  },

  finishSignIn: async (): Promise<void> => {
    queryClient.clear(); // never show a previous user's cached data
    const user = await authApi.me();
    set({ currentUser: user, isAuthenticated: true, signOutReason: null });
    // Analysts are insights-only: no chat.
    if (user.role !== 'analyst') void connectStreamUser(user);
  },

  logout: async () => {
    await authApi.logout();
    queryClient.clear();
    set({ currentUser: null, isAuthenticated: false, signOutReason: null });
    void disconnectStreamUser();
  },

  setCurrentUser: (user: User) => {
    set({ currentUser: user });
  },

  updateCurrentUser: (patch: Partial<User>) => {
    set((state) => (state.currentUser ? { currentUser: { ...state.currentUser, ...patch } } : state));
  },

  setTheme: (theme: Theme) => {
    applyThemeToDOM(theme);
    try {
      localStorage.setItem('flowdesk:theme', theme);
    } catch {
      // ignore
    }
    set({ theme });
  },
}));

// Handle session expiry emitted by the API client interceptor
if (typeof window !== 'undefined') {
  window.addEventListener('flowdesk:session-expired', (e) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const reason = (e as CustomEvent<SignOutReason | undefined>).detail ?? 'expired';
    queryClient.clear();
    useAuthStore.setState({ currentUser: null, isAuthenticated: false, signOutReason: reason });
    void disconnectStreamUser();
  });
}
