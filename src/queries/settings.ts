import { useQuery } from '@tanstack/react-query';
import { settingsApi } from '@/api/settings';
import type { SmtpConfig, UpdateSettingsPayload } from '@/api/settings';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

export function useSettings(options?: { enabled?: boolean }) {
  return useQuery({ queryKey: qk.settings.all, queryFn: () => settingsApi.get(), enabled: options?.enabled ?? true });
}

export function useUpdateSettings() {
  return useApiMutation((payload: UpdateSettingsPayload) => settingsApi.update(payload), { invalidates: AFFECTS.settings });
}

export function useUploadLogo() {
  return useApiMutation((file: File) => settingsApi.uploadLogo(file), { invalidates: AFFECTS.settings });
}

/** Sends a test email; changes nothing. */
export function useTestSmtp() {
  return useApiMutation(({ to, smtp }: { to: string; smtp?: Partial<SmtpConfig> }) => settingsApi.testSmtp(to, smtp), {
    invalidates: [],
  });
}
