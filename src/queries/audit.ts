import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { auditApi } from '@/api/audit';
import type { AuditFilters } from '@/api/audit';
import { qk } from './keys';

export function useAuditLogs(filters: AuditFilters) {
  return useQuery({
    queryKey: qk.audit.list(filters),
    queryFn: ({ signal }) => auditApi.list(filters, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAuditFacets() {
  return useQuery({ queryKey: qk.audit.facets(), queryFn: () => auditApi.facets(), staleTime: 5 * 60_000 });
}
