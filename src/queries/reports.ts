import { useQuery } from '@tanstack/react-query';
import { reportsApi } from '@/api/reports';
import type { ReportPayload } from '@/api/reports';
import { qk } from './keys';
import { AFFECTS, useApiMutation } from './mutation';

export function useReports() {
  return useQuery({ queryKey: qk.reports.list(), queryFn: () => reportsApi.list() });
}

export function useReport(id: string | undefined) {
  return useQuery({ queryKey: qk.reports.detail(id ?? ''), queryFn: () => reportsApi.get(id!), enabled: !!id });
}

export function useReportShares(id: string | undefined) {
  return useQuery({ queryKey: qk.reports.shares(id ?? ''), queryFn: () => reportsApi.listShares(id!), enabled: !!id });
}

/** Public, token-based view of a shared report (no sign-in). Not retried: 404/410 are final. */
export function useSharedReport(token: string | undefined) {
  return useQuery({
    queryKey: qk.reports.shared(token ?? ''),
    queryFn: () => reportsApi.viewShared(token!),
    enabled: !!token,
    retry: false,
    // Each fetch counts as a view of the link; don't count focus changes as views.
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });
}

export function useCreateReport() {
  return useApiMutation((payload: ReportPayload) => reportsApi.create(payload), { invalidates: AFFECTS.reports });
}

export function useUpdateReport() {
  return useApiMutation(({ id, payload }: { id: string; payload: Partial<ReportPayload> }) => reportsApi.update(id, payload), {
    invalidates: AFFECTS.reports,
  });
}

export function useRemoveReport() {
  return useApiMutation((id: string) => reportsApi.remove(id), { invalidates: AFFECTS.reports });
}

export function useCreateReportShare() {
  return useApiMutation(
    ({ id, payload }: { id: string; payload: Parameters<typeof reportsApi.createShare>[1] }) => reportsApi.createShare(id, payload),
    { invalidates: AFFECTS.reports },
  );
}

export function useRevokeReportShare() {
  return useApiMutation(({ id, shareId }: { id: string; shareId: string }) => reportsApi.revokeShare(id, shareId), {
    invalidates: AFFECTS.reports,
  });
}
