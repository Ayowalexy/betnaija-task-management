import { useQuery } from '@tanstack/react-query';
import { profileApi } from '@/api/profile';
import { authApi } from '@/api/auth';
import type { UpdateProfilePayload } from '@/api/profile';
import { useAuthStore } from '@/store/authStore';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

export function useProfile() {
  return useQuery({ queryKey: qk.profile.me(), queryFn: () => profileApi.get() });
}

/** Exact counts for the profile header. */
export function useProfileStats() {
  return useQuery({ queryKey: qk.profile.stats(), queryFn: () => profileApi.stats() });
}

/** Devices the user is signed in on. */
export function useProfileSessions() {
  return useQuery({ queryKey: qk.profile.sessions(), queryFn: () => profileApi.sessions() });
}

/** Saves profile edits and keeps the signed-in user (top bar, menus) in step. */
export function useUpdateProfile() {
  const updateCurrentUser = useAuthStore((s) => s.updateCurrentUser);
  return useApiMutation((payload: UpdateProfilePayload) => profileApi.update(payload), {
    invalidates: AFFECTS.profile,
    onSuccess: (user) => updateCurrentUser(user),
  });
}

export function useChangePassword() {
  return useApiMutation(
    ({ currentPassword, newPassword }: { currentPassword: string; newPassword: string }) =>
      profileApi.changePassword(currentPassword, newPassword),
    { invalidates: AFFECTS.sessions },
  );
}

export function useRevokeSession() {
  return useApiMutation((id: string) => profileApi.revokeSession(id), { invalidates: AFFECTS.sessions });
}

export function useRevokeOtherSessions() {
  return useApiMutation(() => profileApi.revokeOtherSessions(), { invalidates: AFFECTS.sessions });
}

// ── Two-step sign-in (authenticator app) ──

export function useMfaStatus() {
  return useQuery({ queryKey: qk.profile.mfa(), queryFn: () => authApi.mfaStatus() });
}

export function useStartMfaSetup() {
  return useApiMutation(() => authApi.startMfaSetup(), { invalidates: [] });
}

export function useEnableMfa() {
  return useApiMutation((code: string) => authApi.enableMfa(code), { invalidates: [qk.profile.mfa()] });
}

export function useDisableMfa() {
  return useApiMutation((code: string) => authApi.disableMfa(code), { invalidates: [qk.profile.mfa()] });
}

export function useRegenerateRecoveryCodes() {
  return useApiMutation((code: string) => authApi.regenerateRecoveryCodes(code), { invalidates: [qk.profile.mfa()] });
}
