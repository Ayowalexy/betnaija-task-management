import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactElement } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Download, Search, RotateCcw } from 'lucide-react';
import { PageWrapper } from '@/components/layout/PageWrapper';
import { Badge, Button, Input, Select } from '@/components/ui/index';
import { DataTable } from '@/components/shared/DataTable';
import type { Column } from '@/components/shared/DataTable';
import { EmptyState } from '@/components/shared/EmptyState';
import { useDebounce } from '@/hooks/useDebounce';
import { useToast } from '@/hooks/useToast';
import { auditApi } from '@/services/audit';
import type { AuditFacets, AuditFilters, AuditLogEntry } from '@/services/audit';
import { departmentsApi } from '@/services/departments';
import { usersApi } from '@/services/users';
import type { Department, User } from '@/types/index';
import { formatRole, ROLE_LABELS } from '@/lib/roles';
import { actionLabel, entityHref, entityLabel } from '../labels';
import { AuditDetailModal } from './AuditDetailModal';
import styles from './AuditLogPage.module.css';

const PAGE_SIZE = 25;
const FILTER_KEYS = ['search', 'departmentId', 'actorId', 'actorRole', 'entityType', 'action', 'outcome', 'dateFrom', 'dateTo'] as const;

export function AuditLogPage(): ReactElement {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [sp, setSp] = useSearchParams();
  const filters = useMemo(() => {
    const f: AuditFilters = {};
    FILTER_KEYS.forEach((k) => {
      const v = sp.get(k);
      if (v) f[k] = v;
    });
    return f;
  }, [sp]);
  const page = Number(sp.get('page') ?? '1') || 1;

  const [searchDraft, setSearchDraft] = useState(filters.search ?? '');
  const debouncedSearch = useDebounce(searchDraft, 350);
  const [rows, setRows] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [facets, setFacets] = useState<AuditFacets>({ entityTypes: [], actions: [] });
  const [detail, setDetail] = useState<AuditLogEntry | null>(null);
  const [exporting, setExporting] = useState(false);

  const update = useCallback(
    (patch: Partial<Record<(typeof FILTER_KEYS)[number] | 'page', string>>) => {
      setSp((prev) => {
        const next = new URLSearchParams(prev);
        Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        if (!('page' in patch)) next.delete('page');
        // Changing the entity type invalidates an action picked for a different one.
        if ('entityType' in patch) next.delete('action');
        return next;
      });
    },
    [setSp],
  );

  useEffect(() => {
    if ((filters.search ?? '') !== debouncedSearch) update({ search: debouncedSearch });
  }, [debouncedSearch, filters.search, update]);

  useEffect(() => {
    departmentsApi.list({ limit: 200 }).then((r) => setDepartments(r.data)).catch(() => {});
    usersApi.list({ limit: 500 }).then((r) => setUsers(r.data)).catch(() => {});
    auditApi.facets().then(setFacets).catch(() => {});
  }, []);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    auditApi
      .list({ ...filters, page, limit: PAGE_SIZE }, ctrl.signal)
      .then((res) => {
        setRows(res.data);
        setTotal(res.total);
      })
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) toast({ type: 'error', message: err instanceof Error ? err.message : 'Failed to load audit log' });
      })
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [filters, page, toast]);

  const actionOptions = facets.actions
    .filter((a) => !filters.entityType || a.entityType === filters.entityType)
    .map((a) => ({ value: a.action, label: actionLabel(a.entityType, a.action) }))
    .filter((o, i, arr) => arr.findIndex((x) => x.value === o.value) === i);

  const hasFilters = FILTER_KEYS.some((k) => filters[k]);

  /** Exports every row matching the current filters (up to 10k), not just this page. */
  async function handleExport() {
    setExporting(true);
    try {
      const all: AuditLogEntry[] = [];
      for (let p = 1; p <= 20; p++) {
        const res = await auditApi.list({ ...filters, page: p, limit: 500 });
        all.push(...res.data);
        if (all.length >= res.total || !res.data.length) break;
      }
      const XLSX = await import('xlsx');
      const sheet = XLSX.utils.json_to_sheet(
        all.map((e) => ({
          Time: format(new Date(e.createdAt), 'yyyy-MM-dd HH:mm:ss'),
          Actor: e.actorName ?? '',
          Email: e.actorEmail ?? '',
          Role: e.actorRole ? formatRole(e.actorRole) : '',
          Department: e.departmentName ?? '',
          Action: actionLabel(e.entityType, e.action),
          'Entity type': entityLabel(e.entityType),
          'Entity ID': e.entityId ?? '',
          Outcome: e.outcome,
          'HTTP status': e.statusCode,
          Error: e.errorMessage ?? '',
          'IP address': e.ipAddress ?? '',
          Method: e.method,
          Path: e.path,
        })),
      );
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, sheet, 'Audit log');
      XLSX.writeFile(wb, `audit-log-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast({ type: 'success', message: `Exported ${all.length} entries.` });
    } catch (err) {
      toast({ type: 'error', message: err instanceof Error ? err.message : 'Export failed' });
    } finally {
      setExporting(false);
    }
  }

  const columns: Column<AuditLogEntry>[] = [
    {
      key: 'createdAt',
      header: 'When',
      width: '150px',
      render: (e) => (
        <span className={styles.when} title={new Date(e.createdAt).toISOString()}>
          {format(new Date(e.createdAt), 'MMM d, yyyy')}
          <span className={styles.time}>{format(new Date(e.createdAt), 'HH:mm:ss')}</span>
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'User',
      render: (e) =>
        e.actorName || e.actorEmail ? (
          <span className={styles.actor}>
            <span className={styles.actorName}>{e.actorName ?? e.actorEmail}</span>
            <span className={styles.actorMeta}>{[e.actorRole && formatRole(e.actorRole), e.departmentName].filter(Boolean).join(' · ')}</span>
          </span>
        ) : (
          <span className={styles.system}>{e.entityType === 'report' ? 'Public link viewer' : 'Anonymous'}</span>
        ),
    },
    { key: 'action', header: 'Action', render: (e) => <span className={styles.action}>{actionLabel(e.entityType, e.action)}</span> },
    {
      key: 'entity',
      header: 'Record',
      render: (e) => {
        const href = entityHref(e);
        return (
          <span className={styles.entity}>
            <Badge size="sm" variant="default">{entityLabel(e.entityType)}</Badge>
            {e.entityId && (
              href ? (
                <button type="button" className={styles.link} onClick={(ev) => { ev.stopPropagation(); navigate(href); }}>
                  {e.entityId.slice(0, 8)}
                </button>
              ) : (
                <code className={styles.id}>{e.entityId.slice(0, 8)}</code>
              )
            )}
          </span>
        );
      },
    },
    {
      key: 'outcome',
      header: 'Result',
      width: '110px',
      render: (e) => (
        <Badge size="sm" dot variant={e.outcome === 'success' ? 'success' : 'error'}>
          {e.outcome === 'success' ? 'Success' : `Failed ${e.statusCode}`}
        </Badge>
      ),
    },
    { key: 'ip', header: 'IP', width: '120px', render: (e) => <code className={styles.id}>{e.ipAddress ?? '—'}</code> },
  ];

  return (
    <PageWrapper
      title="Audit Log"
      subtitle="Every change made across the platform — who did it, to what, when and from where"
      actions={<Button variant="outline" leftIcon={<Download size={15} />} onClick={handleExport} loading={exporting} disabled={!total}>Export to Excel</Button>}
    >
      <div className={styles.filters}>
        <Input placeholder="Search user, action, path or ID…" leftIcon={<Search size={15} />} value={searchDraft} onChange={(e) => setSearchDraft(e.target.value)} wrapperClassName={styles.search} />
        <Select
          options={[{ value: '', label: 'All departments' }, ...departments.map((d) => ({ value: d.id, label: d.name }))]}
          value={filters.departmentId ?? ''}
          onChange={(e) => update({ departmentId: e.target.value })}
          wrapperClassName={styles.filter}
          aria-label="Department"
        />
        <Select
          options={[{ value: '', label: 'All users' }, ...users.map((u) => ({ value: u.id, label: `${u.name} (${u.email})` }))]}
          value={filters.actorId ?? ''}
          onChange={(e) => update({ actorId: e.target.value })}
          wrapperClassName={styles.filter}
          aria-label="User"
        />
        <Select
          options={[{ value: '', label: 'All roles' }, ...Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))]}
          value={filters.actorRole ?? ''}
          onChange={(e) => update({ actorRole: e.target.value })}
          wrapperClassName={styles.filter}
          aria-label="Role"
        />
        <Select
          options={[{ value: '', label: 'All record types' }, ...facets.entityTypes.map((t) => ({ value: t, label: entityLabel(t) }))]}
          value={filters.entityType ?? ''}
          onChange={(e) => update({ entityType: e.target.value })}
          wrapperClassName={styles.filter}
          aria-label="Record type"
        />
        <Select
          options={[{ value: '', label: 'All actions' }, ...actionOptions]}
          value={filters.action ?? ''}
          onChange={(e) => update({ action: e.target.value })}
          wrapperClassName={styles.filter}
          aria-label="Action"
        />
        <Select
          options={[{ value: '', label: 'Any result' }, { value: 'success', label: 'Success' }, { value: 'failure', label: 'Failed' }]}
          value={filters.outcome ?? ''}
          onChange={(e) => update({ outcome: e.target.value })}
          wrapperClassName={styles.filterSm}
          aria-label="Result"
        />
        <Input type="date" value={filters.dateFrom ?? ''} max={filters.dateTo} onChange={(e) => update({ dateFrom: e.target.value })} wrapperClassName={styles.date} aria-label="From date" />
        <Input type="date" value={filters.dateTo ?? ''} min={filters.dateFrom} onChange={(e) => update({ dateTo: e.target.value })} wrapperClassName={styles.date} aria-label="To date" />
        {hasFilters && (
          <Button variant="ghost" size="sm" leftIcon={<RotateCcw size={13} />} onClick={() => { setSearchDraft(''); setSp(new URLSearchParams()); }}>
            Clear
          </Button>
        )}
      </div>

      <p className={styles.count}>{loading ? 'Loading…' : `${total.toLocaleString()} entr${total === 1 ? 'y' : 'ies'}`}</p>

      <DataTable<AuditLogEntry>
        columns={columns}
        data={rows}
        keyExtractor={(e) => e.id}
        onRowClick={setDetail}
        loading={loading && !rows.length}
        serverPagination={{ page, pageSize: PAGE_SIZE, totalItems: total, onPageChange: (p) => update({ page: String(p) }) }}
        emptyState={<EmptyState title="No audit entries" description={hasFilters ? 'Nothing matches these filters.' : 'Actions will appear here as people use the platform.'} />}
      />

      <AuditDetailModal entry={detail} onClose={() => setDetail(null)} />
    </PageWrapper>
  );
}
