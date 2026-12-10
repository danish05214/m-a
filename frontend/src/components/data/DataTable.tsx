import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Inbox, Pencil, Search, Undo2, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import type { ColumnDef, Row } from '../../types';
import { cn, formatCell, isChecked } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { TooltipBubble, tooltipPos, type TooltipPos } from '../ui/Tooltip';

interface DataTableProps {
  columns: ColumnDef[];
  rows: Row[];
  idKey: string;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  /** Adds a row-level edit button. */
  onEditRow?: (row: Row) => void;
  /** Rendered in the selection bar when rows are selected. */
  bulkActions?: ReactNode;
  defaultPageSize?: number;
  emptyMessage?: string;
  renderCell?: (col: ColumnDef, row: Row) => ReactNode | undefined;
  /** Inline editing: selected rows render their cells as inputs bound to these drafts (keyed by row id). */
  inlineEdit?: {
    drafts: Record<string, Row>;
    errors?: Record<string, Record<string, string>>;
    onChange: (id: string, key: string, value: string) => void;
    disabled?: boolean;
  };
}

type Sort = { key: string; dir: 'asc' | 'desc' } | null;
const PAGE_SIZES = [5, 10, 20, 50];
const EMPTY = new Set<string>();

export function DataTable({
  columns,
  rows,
  idKey,
  selectable = false,
  selectedIds = EMPTY,
  onSelectionChange,
  onEditRow,
  bulkActions,
  defaultPageSize = 10,
  emptyMessage = 'No records match your filters.',
  renderCell,
  inlineEdit,
}: DataTableProps) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState<Sort>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  // Themed tooltip for truncated cells (replaces the browser's native title tooltip).
  const [cellTip, setCellTip] = useState<{ el: HTMLElement; text: string; pos: TooltipPos } | null>(null);
  useEffect(() => {
    if (!cellTip) return;
    const hide = () => setCellTip(null);
    window.addEventListener('scroll', hide, true);
    return () => window.removeEventListener('scroll', hide, true);
  }, [cellTip]);

  const filterCols = columns.filter((c) => c.filterable && c.options);
  const activeFilterCount = Object.values(filters).filter(Boolean).length + (query ? 1 : 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let result = rows.filter((r) => Object.entries(filters).every(([k, v]) => !v || r[k] === v));
    if (q) result = result.filter((r) => columns.some((c) => (r[c.key] ?? '').toLowerCase().includes(q) || formatCell(c, r[c.key]).toLowerCase().includes(q)));
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      result = [...result].sort((a, b) => {
        const av = a[sort.key] ?? '';
        const bv = b[sort.key] ?? '';
        const cmp = col?.type === 'number' ? Number(av) - Number(bv) : av.localeCompare(bv, undefined, { numeric: true, sensitivity: 'base' });
        return sort.dir === 'asc' ? cmp : -cmp;
      });
    }
    return result;
  }, [rows, columns, query, filters, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const start = (page - 1) * pageSize;
  const pageRows = filtered.slice(start, start + pageSize);
  const pageIds = pageRows.map((r) => r[idKey]!);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const someOnPage = pageIds.some((id) => selectedIds.has(id));

  const setSelection = (fn: (s: Set<string>) => void) => {
    const next = new Set(selectedIds);
    fn(next);
    onSelectionChange?.(next);
  };
  const toggleRow = (id: string) => setSelection((s) => (s.has(id) ? s.delete(id) : s.add(id)));
  const togglePage = () => setSelection((s) => pageIds.forEach((id) => (allOnPage ? s.delete(id) : s.add(id))));
  const toggleSort = (key: string) => setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null));
  const resetPage = <T,>(fn: (v: T) => void) => (v: T) => { fn(v); setPage(1); };

  return (
    <div className="card overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <label className="relative block w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="input pl-9"
            placeholder="Search table…"
            value={query}
            onChange={(e) => resetPage(setQuery)(e.target.value)}
            aria-label="Search table"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {filterCols.map((c) => {
            const v = filters[c.key] ?? '';
            return (
              <div key={c.key} className="w-48">
                <Select
                  prefix={c.label}
                  value={v}
                  onChange={(nv) => resetPage(setFilters)({ ...filters, [c.key]: nv })}
                  options={[{ value: '', label: `All` }, ...c.options!.map((o) => ({ value: o, label: o }))]}
                  placeholder={c.label}
                  highlighted={!!v}
                  withTone={c.badge}
                  aria-label={`Filter by ${c.label}`}
                />
              </div>
            );
          })}
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => { setFilters({}); setQuery(''); setPage(1); }}>
              <X /> Clear
            </Button>
          )}
        </div>
      </div>

      {/* Selection bar */}
      {selectable && selectedIds.size > 0 && (
        <div className="animate-fade-in flex flex-wrap items-center gap-3 border-b border-brand-100 bg-brand-50 px-4 py-2.5 text-sm">
          <span className="font-medium text-brand-800">{selectedIds.size} selected</span>
          <div className="flex gap-2">{bulkActions}</div>
          <button className="ml-auto text-brand-700 hover:underline" onClick={() => onSelectionChange?.(new Set())}>
            Clear selection
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead className="bg-slate-50/80">
            <tr className="border-b border-slate-200">
              {selectable && (
                <th className="w-12 px-4 py-3">
                  <input
                    type="checkbox"
                    className="size-4 cursor-pointer rounded accent-brand-600"
                    checked={allOnPage}
                    ref={(el) => { if (el) el.indeterminate = !allOnPage && someOnPage; }}
                    onChange={togglePage}
                    aria-label="Select all rows on this page"
                  />
                </th>
              )}
              {columns.map((c) => {
                const active = sort?.key === c.key;
                const SortIcon = !active ? ChevronsUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
                const numeric = c.currency || c.type === 'number';
                const icon = <SortIcon className={cn('size-3.5 shrink-0', !active && 'opacity-0 group-hover:opacity-60')} />;
                return (
                  <th key={c.key} style={{ minWidth: c.width }} className={cn('px-3 py-3 align-middle', numeric ? 'text-right' : 'text-left')} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                    <button
                      onClick={() => toggleSort(c.key)}
                      className={cn('group inline-flex items-center gap-1 text-xs font-semibold tracking-wide uppercase', numeric ? 'flex-row-reverse text-right' : 'text-left', active ? 'text-brand-700' : 'text-slate-500 hover:text-slate-800')}
                    >
                      {c.label}
                      {icon}
                    </button>
                  </th>
                );
              })}
              {onEditRow && <th className="w-14 px-3 py-3"><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody
            className="divide-y divide-slate-100"
            onMouseOver={(e) => {
              const td = (e.target as HTMLElement).closest<HTMLElement>('td[data-tip]');
              if (!td || td.scrollWidth <= td.clientWidth) return setCellTip(null);
              if (cellTip?.el !== td) setCellTip({ el: td, text: td.dataset.tip!, pos: tooltipPos(td, 'top') });
            }}
            onMouseLeave={() => setCellTip(null)}
          >
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (selectable ? 1 : 0) + (onEditRow ? 1 : 0)} className="px-4 py-16 text-center">
                  <Inbox className="mx-auto size-10 text-slate-300" />
                  <p className="mt-2 text-sm font-medium text-slate-700">Nothing to show</p>
                  <p className="text-sm text-slate-500">{emptyMessage}</p>
                </td>
              </tr>
            ) : (
              pageRows.map((row) => {
                const id = row[idKey]!;
                const selected = selectedIds.has(id);
                return (
                  <tr
                    key={id}
                    onClick={selectable ? () => toggleRow(id) : undefined}
                    className={cn('group transition-colors', selectable && 'cursor-pointer', selected ? 'bg-brand-50/70' : 'hover:bg-slate-50')}
                  >
                    {selectable && (
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" className="size-4 cursor-pointer accent-brand-600" checked={selected} onChange={() => toggleRow(id)} aria-label={`Select ${id}`} />
                      </td>
                    )}
                    {columns.map((c, i) => {
                      const draft = selected ? inlineEdit?.drafts[id] : undefined;
                      if (draft && c.key !== idKey) {
                        const value = draft[c.key] ?? '';
                        const error = inlineEdit?.errors?.[id]?.[c.key];
                        const changed = (row[c.key] ?? '') !== value;
                        return (
                          <td
                            key={c.key}
                            style={{ minWidth: Math.max(c.width ?? 140, 140) }}
                            className="px-2 py-1.5 align-top"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <CellEditor
                              col={c}
                              value={value}
                              error={error}
                              changed={changed}
                              oldValue={row[c.key] ?? ''}
                              disabled={inlineEdit?.disabled}
                              onChange={(v) => inlineEdit?.onChange(id, c.key, v)}
                              label={`${c.label} for ${id}`}
                            />
                          </td>
                        );
                      }
                      const custom = renderCell?.(c, row);
                      const text = formatCell(c, row[c.key]);
                      return (
                        <td
                          key={c.key}
                          data-tip={text}
                          style={{ maxWidth: Math.max(c.width ?? 140, 140) }}
                          className={cn(
                            'truncate px-3 py-3 text-slate-700',
                            i === 0 && 'font-mono text-xs font-medium text-brand-700',
                            (c.currency || c.type === 'number') && 'text-right tabular-nums',
                          )}
                        >
                          {custom !== undefined ? custom : c.badge ? <Badge value={row[c.key] ?? ''} /> : text}
                        </td>
                      );
                    })}
                    {onEditRow && (
                      <td className="px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onEditRow(row)}
                          className="rounded-lg p-1.5 text-slate-400 opacity-60 transition group-hover:opacity-100 hover:bg-brand-100 hover:text-brand-700"
                          aria-label={`Edit ${id}`}
                          title="Edit"
                        >
                          <Pencil className="size-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        {cellTip && <TooltipBubble pos={cellTip.pos}>{cellTip.text}</TooltipBubble>}
      </div>

      {/* Footer */}
      <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm text-slate-500 sm:flex-row">
        <div className="flex items-center gap-3">
          <span>
            {filtered.length === 0 ? 'No results' : <>Showing <b className="font-medium text-slate-700">{start + 1}–{Math.min(start + pageSize, filtered.length)}</b> of <b className="font-medium text-slate-700">{filtered.length}</b></>}
            {filtered.length !== rows.length && ` (filtered from ${rows.length})`}
          </span>
          <div className="w-28">
            <Select
              size="sm"
              value={String(pageSize)}
              onChange={(v) => { setPageSize(Number(v)); setPage(1); }}
              options={PAGE_SIZES.map((n) => ({ value: String(n), label: `${n} / page` }))}
              aria-label="Rows per page"
            />
          </div>
        </div>
        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      </div>
    </div>
  );
}

/** Compact input used for a cell while its row is being edited inline. */
function CellEditor({ col, value, onChange, error, changed, oldValue, disabled, label }: {
  col: ColumnDef; value: string; onChange: (v: string) => void; error?: string; changed: boolean; oldValue: string; disabled?: boolean; label: string;
}) {
  const oldText = oldValue ? formatCell(col, oldValue) : 'empty';
  const stateCls = cn(error && 'border-red-400! focus:ring-red-100!', !error && changed && 'border-amber-400! bg-amber-50/60!');
  let input: ReactNode;
  if (col.type === 'select') {
    const opts = [...(col.options ?? [])];
    if (value && !opts.includes(value)) opts.push(value);
    input = <Select size="sm" value={value} onChange={onChange} options={opts} withTone={col.badge} disabled={disabled} invalid={!!error} className={stateCls} aria-label={label} />;
  } else if (col.type === 'checkbox') {
    input = (
      <input
        type="checkbox"
        className={cn('size-4 accent-brand-600', changed && 'outline-2 outline-offset-2 outline-amber-400')}
        checked={isChecked(value)}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(e.target.checked ? 'Yes' : 'No')}
      />
    );
  } else {
    const numeric = col.currency || col.type === 'number';
    input = (
      <div className="relative">
        {col.currency && <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-slate-400">$</span>}
        <input
          className={cn('input h-8 px-2.5 text-sm', col.currency && 'pl-6', numeric && 'text-right tabular-nums', stateCls)}
          type={col.type === 'date' ? 'date' : numeric ? 'number' : 'text'}
          inputMode={numeric ? 'decimal' : undefined}
          value={value}
          disabled={disabled}
          aria-label={label}
          aria-invalid={error ? true : undefined}
          title={error}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-0.5">
      {input}
      {error && <span className="text-[11px] leading-tight text-red-600">{error}</span>}
      {!error && changed && (
        <span className="animate-fade-in flex min-w-0 items-center gap-1 text-[11px] leading-tight text-slate-500">
          <span className="min-w-0 truncate" title={`Was ${oldText}`}>
            Was <s className="decoration-slate-400">{oldText}</s>
          </span>
          <button
            type="button"
            onClick={() => onChange(oldValue)}
            disabled={disabled}
            className="ml-auto shrink-0 rounded p-0.5 text-brand-700 hover:bg-brand-100"
            aria-label={`Undo change to ${label}`}
            title="Undo"
          >
            <Undo2 className="size-3" aria-hidden="true" />
          </button>
        </span>
      )}
    </div>
  );
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (p: number) => void }) {
  // 1 … 4 5 [6] 7 8 … 12
  const items: (number | '…')[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) items.push(p);
    else if (items[items.length - 1] !== '…') items.push('…');
  }
  const navBtn = 'grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:pointer-events-none disabled:opacity-35';
  return (
    <nav className="flex items-center gap-1" aria-label="Pagination">
      <button className={navBtn} onClick={() => onChange(page - 1)} disabled={page === 1} aria-label="Previous page">
        <ChevronLeft className="size-4" />
      </button>
      {items.map((it, i) =>
        it === '…' ? (
          <span key={`e${i}`} className="px-1 text-slate-400">…</span>
        ) : (
          <button
            key={it}
            onClick={() => onChange(it)}
            aria-current={it === page ? 'page' : undefined}
            className={cn('h-8 min-w-8 rounded-lg px-2 text-sm font-medium tabular-nums transition-colors', it === page ? 'bg-brand-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100')}
          >
            {it}
          </button>
        ),
      )}
      <button className={navBtn} onClick={() => onChange(page + 1)} disabled={page === totalPages} aria-label="Next page">
        <ChevronRight className="size-4" />
      </button>
    </nav>
  );
}
