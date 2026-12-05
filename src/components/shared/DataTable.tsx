import { cn } from '@/lib/cn';
import { useState, useMemo } from 'react';
import type { ReactNode, ReactElement } from 'react';
import { ArrowUp, ArrowDown, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { usePagination } from '@/hooks/usePagination';
import { EmptyState } from './EmptyState';

const TH_CLASS =
  'whitespace-nowrap border-b border-b-border-default px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-text-secondary';
const TD_CLASS = 'px-4 py-3 align-middle text-text-primary';
const TR_CLASS = 'border-b border-b-border-subtle transition-colors duration-100 ease-ui last:border-b-0';
const PAGE_BTN_CLASS =
  'inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md border border-border-default bg-card-bg px-2 py-0 font-sans text-xs font-medium text-text-primary transition-colors duration-100 ease-ui enabled:hover:border-border-strong enabled:hover:bg-bg-subtle disabled:cursor-not-allowed disabled:opacity-40';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortable?: boolean;
  width?: string;
}

interface ServerPagination {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  emptyState?: ReactNode;
  checkboxSelection?: boolean;
  pageSize?: number;
  stickyHeader?: boolean;
  // When set, `data` is treated as just the current page (already fetched from the server) —
  // pagination controls drive `onPageChange` instead of slicing `data` client-side. Sorting
  // still only applies within the current page's rows, since sort isn't sent to the server.
  serverPagination?: ServerPagination;
  // When set, clicking a sortable header asks the server to re-sort (via `onSort`) instead of
  // sorting the current page's rows locally; `key`/`dir` drive the header arrows.
  serverSort?: ServerSort;
}

interface ServerSort {
  key: string | null;
  dir: 'asc' | 'desc' | null;
  onSort: (key: string) => void;
}

type SortDir = 'asc' | 'desc' | null;

// ── Sub-components ─────────────────────────────────────────────────────────

interface TableHeaderProps<T> {
  columns: Column<T>[];
  sortKey: string | null;
  sortDir: SortDir;
  onSort: (key: string) => void;
  checkboxSelection: boolean;
  allSelected: boolean;
  onSelectAll: () => void;
}

function TableHeader<T>({
  columns,
  sortKey,
  sortDir,
  onSort,
  checkboxSelection,
  allSelected,
  onSelectAll,
}: TableHeaderProps<T>): ReactElement {
  return (
    <thead className="bg-bg-subtle group-data-[sticky=true]/table:sticky group-data-[sticky=true]/table:top-0 group-data-[sticky=true]/table:z-(--z-raised)">
      <tr>
        {checkboxSelection && (
          <th className={cn(TH_CLASS, 'w-10 pl-4')}>
            <input
              type="checkbox"
              checked={allSelected}
              onChange={onSelectAll}
              aria-label="Select all rows"
            />
          </th>
        )}
        {columns.map((col) => {
          const isActive = sortKey === col.key;
          return (
            <th
              key={col.key}
              className={cn(TH_CLASS, col.sortable && 'cursor-pointer select-none hover:text-text-primary')}
              style={col.width ? { width: col.width } : undefined}
              onClick={col.sortable ? () => onSort(col.key) : undefined}
            >
              <span className="inline-flex items-center gap-1">
                {col.header}
                {col.sortable && (
                  <span className={cn('inline-flex shrink-0 text-text-tertiary', isActive && 'text-primary')} aria-hidden="true">
                    {!isActive && <ArrowUpDown size={12} />}
                    {isActive && sortDir === 'asc' && <ArrowUp size={12} />}
                    {isActive && sortDir === 'desc' && <ArrowDown size={12} />}
                  </span>
                )}
              </span>
            </th>
          );
        })}
      </tr>
    </thead>
  );
}

interface TableBodyProps<T> {
  columns: Column<T>[];
  rows: T[];
  keyExtractor: (row: T) => string;
  onRowClick?: (row: T) => void;
  loading: boolean;
  emptyState: ReactNode;
  checkboxSelection: boolean;
  selectedIds: Set<string>;
  onToggleRow: (id: string) => void;
}

function TableBody<T>({
  columns,
  rows,
  keyExtractor,
  onRowClick,
  loading,
  emptyState,
  checkboxSelection,
  selectedIds,
  onToggleRow,
}: TableBodyProps<T>): ReactElement {
  const colSpan = columns.length + (checkboxSelection ? 1 : 0);

  if (loading) {
    return (
      <tbody >
        {Array.from({ length: 5 }, (_, i) => (
          <tr key={i} className={TR_CLASS}>
            {checkboxSelection && (
              <td className={cn(TD_CLASS, 'w-10 pl-4')}>
                <span className="h-3.5 rounded-sm bg-[linear-gradient(90deg,_var(--color-bg-muted)_0%,_var(--color-bg-subtle)_50%,_var(--color-bg-muted)_100%)] bg-[length:200%_100%] animate-shimmer w-4 h-4 block rounded-[4px]" aria-hidden="true" />
              </td>
            )}
            {columns.map((col) => (
              <td key={col.key} className="py-3 px-4">
                <span
                  className="h-3.5 rounded-sm bg-[linear-gradient(90deg,_var(--color-bg-muted)_0%,_var(--color-bg-subtle)_50%,_var(--color-bg-muted)_100%)] bg-[length:200%_100%] animate-shimmer"
                  style={{ width: `${60 + ((i * 13 + col.key.length * 7) % 35)}%` }}
                  aria-hidden="true"
                />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    );
  }

  if (rows.length === 0) {
    return (
      <tbody >
        <tr className="[&_td]:p-0 [&_td]:border-0">
          <td colSpan={colSpan}>
            {emptyState ?? (
              <EmptyState title="No data" description="Nothing to display here yet." />
            )}
          </td>
        </tr>
      </tbody>
    );
  }

  return (
    <tbody >
      {rows.map((row) => {
        const id = keyExtractor(row);
        const isSelected = selectedIds.has(id);
        return (
          <tr
            key={id}
            className={cn(TR_CLASS, onRowClick && 'cursor-pointer hover:bg-primary-subtle', isSelected && 'bg-primary-subtle')}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
          >
            {checkboxSelection && (
              <td
                className={cn(TD_CLASS, 'w-10 pl-4')}
                onClick={(e) => e.stopPropagation()}
              >
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => onToggleRow(id)}
                  aria-label={`Select row ${id}`}
                />
              </td>
            )}
            {columns.map((col) => (
              <td key={col.key} className="py-3 px-4 text-text-primary align-middle">
                {col.render(row)}
              </td>
            ))}
          </tr>
        );
      })}
    </tbody>
  );
}

interface PaginationControlsProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  canPrev: boolean;
  canNext: boolean;
  goToPage: (p: number) => void;
  prevPage: () => void;
  nextPage: () => void;
}

function PaginationControls({
  page,
  totalPages,
  totalItems,
  pageSize,
  canPrev,
  canNext,
  goToPage,
  prevPage,
  nextPage,
}: PaginationControlsProps): ReactElement {
  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, totalItems);

  // Build page number array with ellipsis
  const pages: (number | 'dots')[] = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const result: (number | 'dots')[] = [1];
    if (page > 3) result.push('dots');
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);
    for (let i = start; i <= end; i++) result.push(i);
    if (page < totalPages - 2) result.push('dots');
    result.push(totalPages);
    return result;
  }, [totalPages, page]);

  return (
    <div className="flex items-center justify-between py-3 px-4 border-t border-t-border-default bg-bg-subtle gap-4 flex-wrap" role="navigation" aria-label="Table pagination">
      <span className="text-xs text-text-secondary whitespace-nowrap">
        Showing {startItem}–{endItem} of {totalItems}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className={PAGE_BTN_CLASS}
          onClick={prevPage}
          disabled={!canPrev}
          aria-label="Previous page"
        >
          <ChevronLeft size={14} />
        </button>

        {pages.map((p, i) =>
          p === 'dots' ? (
            <span key={`dots-${i}`} className="text-xs text-text-tertiary py-0 px-1 inline-flex items-center">…</span>
          ) : (
            <button
              key={p}
              type="button"
              className={cn(PAGE_BTN_CLASS, p === page && 'border-primary bg-primary text-primary-text')}
              onClick={() => goToPage(p)}
              aria-label={`Page ${p}`}
              aria-current={p === page ? 'page' : undefined}
            >
              {p}
            </button>
          ),
        )}

        <button
          type="button"
          className={PAGE_BTN_CLASS}
          onClick={nextPage}
          disabled={!canNext}
          aria-label="Next page"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

// ── Main DataTable ──────────────────────────────────────────────────────────

export function DataTable<T>({
  columns,
  data,
  keyExtractor,
  onRowClick,
  loading = false,
  emptyState,
  checkboxSelection = false,
  pageSize = 10,
  stickyHeader = false,
  serverPagination,
  serverSort,
}: DataTableProps<T>): ReactElement {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const sortedData = useMemo(() => {
    if (serverSort || !sortKey || !sortDir) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return data;
    return [...data].sort((a, b) => {
      const aVal = col.render(a);
      const bVal = col.render(b);
      const aStr = String(aVal ?? '').toLowerCase();
      const bStr = String(bVal ?? '').toLowerCase();
      const cmp = aStr < bStr ? -1 : aStr > bStr ? 1 : 0;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [data, sortKey, sortDir, columns, serverSort]);

  // Always called (rules of hooks) — only its result is used when serverPagination is absent.
  const clientPagination = usePagination(sortedData, pageSize);

  const page = serverPagination?.page ?? clientPagination.page;
  const effectivePageSize = serverPagination?.pageSize ?? pageSize;
  const totalItems = serverPagination?.totalItems ?? data.length;
  const totalPages = serverPagination
    ? Math.max(1, Math.ceil(serverPagination.totalItems / serverPagination.pageSize))
    : clientPagination.totalPages;
  const paginatedItems = serverPagination ? sortedData : clientPagination.paginatedItems;
  const goToPage = serverPagination ? serverPagination.onPageChange : clientPagination.goToPage;
  const nextPage = serverPagination
    ? () => serverPagination.onPageChange(Math.min(page + 1, totalPages))
    : clientPagination.nextPage;
  const prevPage = serverPagination
    ? () => serverPagination.onPageChange(Math.max(page - 1, 1))
    : clientPagination.prevPage;
  const canNext = page < totalPages;
  const canPrev = page > 1;

  const handleSort = (key: string): void => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
      setSortDir(null);
    }
  };

  const allSelected =
    paginatedItems.length > 0 &&
    paginatedItems.every((row) => selectedIds.has(keyExtractor(row)));

  const handleSelectAll = (): void => {
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        paginatedItems.forEach((row) => next.delete(keyExtractor(row)));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        paginatedItems.forEach((row) => next.add(keyExtractor(row)));
        return next;
      });
    }
  };

  const handleToggleRow = (id: string): void => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div data-sticky={stickyHeader} className="group/table w-full overflow-x-auto rounded-lg border border-border-default bg-card-bg">
      <table className="w-full border-collapse text-sm font-sans text-text-primary" role="grid">
        <TableHeader
          columns={columns}
          sortKey={serverSort ? serverSort.key : sortKey}
          sortDir={serverSort ? serverSort.dir : sortDir}
          onSort={serverSort ? serverSort.onSort : handleSort}
          checkboxSelection={checkboxSelection}
          allSelected={allSelected}
          onSelectAll={handleSelectAll}
        />
        <TableBody
          columns={columns}
          rows={paginatedItems}
          keyExtractor={keyExtractor}
          onRowClick={onRowClick}
          loading={loading}
          emptyState={emptyState}
          checkboxSelection={checkboxSelection}
          selectedIds={selectedIds}
          onToggleRow={handleToggleRow}
        />
      </table>
      {!loading && totalItems > effectivePageSize && (
        <PaginationControls
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={effectivePageSize}
          canPrev={canPrev}
          canNext={canNext}
          goToPage={goToPage}
          prevPage={prevPage}
          nextPage={nextPage}
        />
      )}
    </div>
  );
}
