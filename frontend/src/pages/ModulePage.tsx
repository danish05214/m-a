import { Download, ExternalLink, Save, Upload, X } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { DataTable } from '../components/data/DataTable';
import { ImportDialog } from '../components/data/ImportDialog';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { ModulePageSkeleton } from '../components/ui/Skeleton';
import { usePageLoad } from '../hooks/usePageLoad';
import { MODULES } from '../config/modules';
import { useData } from '../context/DataContext';
import { useAccess } from '../hooks/useAccess';
import { useVisibleColumns } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import type { ColumnDef, ModuleConfig, ModuleKey, Row } from '../types';
import { isTracked } from '../utils/completeness';
import { downloadText, toCSV } from '../utils/csv';
import { isChecked } from '../utils/format';

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation(); // clicking a link mustn't select the row
const linkCls = 'inline-flex items-center gap-1 font-medium text-brand-700 hover:underline';

/**
 * Table cell content: "Missing" for a blank tracked field, a link for a document address (ColumnDef.url) or for a
 * value that points at records in another workstream (ColumnDef.linksTo); undefined = the table's default.
 */
function renderCell(config: ModuleConfig, c: ColumnDef, row: Row, counts?: Map<string, number>): ReactNode | undefined {
  const v = (row[c.key] ?? '').trim();
  if (c.type === 'checkbox') {
    const on = isChecked(v);
    return <input type="checkbox" checked={on} readOnly tabIndex={-1} aria-label={`${c.label}: ${on ? 'Yes' : 'No'}`} className="pointer-events-none size-4 accent-brand-600" />;
  }
  if (c.key !== config.idKey && !v && isTracked(config, c.key)) {
    return <span className="rounded-md bg-red-50 px-1.5 py-0.5 font-sans text-[11px] font-medium text-red-700">Missing</span>;
  }
  if (c.url && /^https?:\/\//i.test(v)) {
    return (
      <a href={v} target="_blank" rel="noopener noreferrer" onClick={stop} className={linkCls}>
        Open document <ExternalLink className="size-3.5" aria-hidden="true" />
      </a>
    );
  }
  if (c.linksTo && v && counts) {
    const { module: target, key, label } = c.linksTo;
    const n = counts.get(v) ?? 0;
    if (!n) {
      return (
        <span title={`No ${MODULES[target].title} record has ${v}`}>
          {v} <span className="rounded-md bg-amber-50 px-1.5 py-0.5 font-sans text-[11px] font-medium text-amber-700">No {label} found</span>
        </span>
      );
    }
    return (
      <Link
        to={`${MODULES[target].path}?field=${encodeURIComponent(key)}&value=${encodeURIComponent(v)}`}
        onClick={stop}
        className={linkCls}
        title={`Open ${n} ${label} record${n === 1 ? '' : 's'} in ${MODULES[target].title}`}
      >
        {v}
        <span className="font-normal text-slate-400">· {n} {label}{n === 1 ? '' : 's'}</span>
      </Link>
    );
  }
  return undefined;
}

/** Generic list page used by Vendor, Contract, IT and FP&A. Keyed by module in App so state resets on switch. */
export function ModulePage({ module }: { module: ModuleKey }) {
  const config = MODULES[module];
  const { data, updateRows, importRows } = useData();
  const toast = useToast();
  const access = useAccess();
  const canEdit = access.canEdit(module); // Viewers are read-only in this workstream
  const rows = data[module];

  // ?missing=<field> (from the dashboards) shows only records where that field is blank.
  const [params, setParams] = useSearchParams();
  const missingKey = params.get('missing') ?? '';
  const missingCol = isTracked(config, missingKey) ? config.columns.find((c) => c.key === missingKey) : undefined;
  // ?field=<key>&value=<v> (from a link in another workstream, e.g. an application's vendor) shows only records with that value.
  const linkValue = (params.get('value') ?? '').trim();
  const linkCol = linkValue ? config.columns.find((c) => c.key === params.get('field')) : undefined;
  let tableRows = missingCol ? rows.filter((r) => !(r[missingCol.key] ?? '').trim()) : rows;
  if (linkCol) tableRows = tableRows.filter((r) => (r[linkCol.key] ?? '').trim() === linkValue);

  // For columns that point at another workstream (ColumnDef.linksTo): value → number of matching records there.
  const linkCounts = useMemo(() => {
    const out: Record<string, Map<string, number>> = {};
    for (const c of config.columns) {
      if (!c.linksTo || !access.canAccess(c.linksTo.module)) continue;
      const counts = new Map<string, number>();
      for (const r of data[c.linksTo.module]) {
        const v = (r[c.linksTo.key] ?? '').trim();
        if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
      }
      out[c.key] = counts;
    }
    return out;
  }, [config, data, access]);

  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Checked rows become editable in the grid; their working copies live here, keyed by row id.
  const [drafts, setDrafts] = useState<Record<string, Row>>({});
  const [cellErrors, setCellErrors] = useState<Record<string, Record<string, string>>>({});
  // Panels stay mounted while their close animation plays: `open` flips first, then `onExited` unmounts.
  const [importer, setImporter] = useState<{ open: boolean; key: number } | null>(null);
  const closeImporter = () => setImporter((i) => (i ? { ...i, open: false } : i));

  const [saving, setSaving] = useState(false);
  const loading = usePageLoad();
  const visibleColumns = useVisibleColumns(module, config.columns);

  const selectedRows = rows.filter((r) => selected.has(r[config.idKey]!));

  /** Sync drafts with the selection: newly checked rows get a fresh copy, unchecked rows drop theirs. */
  const changeSelection = (ids: Set<string>) => {
    setSelected(ids);
    setDrafts((prev) => {
      const next: Record<string, Row> = {};
      for (const r of rows) {
        const id = r[config.idKey]!;
        if (ids.has(id)) next[id] = prev[id] ?? { ...r };
      }
      return next;
    });
    setCellErrors((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => ids.has(id))));
  };

  const editCell = (id: string, key: string, value: string) => {
    setDrafts((d) => ({ ...d, [id]: { ...d[id]!, [key]: value } }));
    setCellErrors((e) => (e[id]?.[key] ? { ...e, [id]: { ...e[id], [key]: '' } } : e));
  };

  const changedDrafts = selectedRows
    .map((r) => ({ original: r, draft: drafts[r[config.idKey]!] }))
    .filter(({ original, draft }) => draft && config.columns.some((c) => (original[c.key] ?? '').trim() !== (draft[c.key] ?? '').trim()));

  const discardEdits = () => changeSelection(new Set());

  const saveEdits = async () => {
    if (!changedDrafts.length) return toast('No changes to save.');
    const errs: Record<string, Record<string, string>> = {};
    for (const { draft } of changedDrafts) {
      for (const c of config.columns) {
        const v = (draft![c.key] ?? '').trim();
        const msg = c.required && !v ? 'Required' : v && (c.type === 'number' || c.currency) && Number.isNaN(Number(v)) ? 'Must be a number' : '';
        if (msg) (errs[draft![config.idKey]!] ??= {})[c.key] = msg;
      }
    }
    setCellErrors(errs);
    if (Object.keys(errs).length) return toast('Fix the highlighted cells before saving.');

    setSaving(true);
    let changed = 0;
    try {
      changed = await updateRows(
        module,
        changedDrafts.map(({ draft }) => Object.fromEntries(Object.entries(draft!).map(([k, v]) => [k, v.trim()]))),
        changedDrafts.length > 1,
      );
    } catch (err) {
      setSaving(false);
      return toast(err instanceof Error ? err.message : 'Couldn’t save. Please try again.', 'error');
    }
    setSaving(false);
    changeSelection(new Set());
    toast(
      changed
        ? `Changes to ${changed} record${changed > 1 ? 's' : ''} sent for review. An email has been sent to the approver — the record will be updated automatically once approved.`
        : 'No changes to save.',
    );
  };

  if (loading) return <ModulePageSkeleton />;

  const exportCsv = () => {
    const source = selectedRows.length ? selectedRows : rows;
    downloadText(
      `${config.key}-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV([config.columns.map((c) => c.label), ...source.map((r) => config.columns.map((c) => r[c.key] ?? ''))]),
    );
    toast(`Exported ${source.length} ${config.title.toLowerCase()} record(s).`);
  };

  return (
    <>
      <PageHeader
        icon={config.icon}
        title={config.title}
        description={config.description}
        actions={
          <>
            <Button variant="secondary" onClick={exportCsv}>
              <Download /> Export{selectedRows.length ? ` (${selectedRows.length})` : ''}
            </Button>
            {canEdit && (
              <Button variant="secondary" onClick={() => setImporter({ open: true, key: Date.now() })}>
                <Upload /> Import
              </Button>
            )}
          </>
        }
      />

      {linkCol && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5 text-sm text-brand-900 ring-1 ring-brand-100">
          Showing <b>{tableRows.length}</b> record{tableRows.length === 1 ? '' : 's'} with {linkCol.label} <b>{linkValue}</b>
          <button onClick={() => setParams({}, { replace: true })} className="ml-auto font-medium text-brand-700 hover:underline">Show all records</button>
        </div>
      )}

      {missingCol && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5 text-sm text-brand-900 ring-1 ring-brand-100">
          Showing <b>{tableRows.length}</b> record{tableRows.length === 1 ? '' : 's'} missing <b>{missingCol.label}</b>
          <button onClick={() => setParams({}, { replace: true })} className="ml-auto font-medium text-brand-700 hover:underline">Show all records</button>
        </div>
      )}

      <DataTable
        columns={visibleColumns}
        rows={tableRows}
        renderCell={(c, row) => renderCell(config, c, row, linkCounts[c.key])}
        idKey={config.idKey}
        selectable={canEdit}
        selectedIds={selected}
        onSelectionChange={changeSelection}
        inlineEdit={{ drafts, errors: cellErrors, onChange: editCell, disabled: saving }}
        bulkActions={
          <>
            <Button size="sm" onClick={saveEdits} loading={saving} disabled={!changedDrafts.length}>
              <Save /> {saving ? 'Saving…' : `Save changes${changedDrafts.length ? ` (${changedDrafts.length})` : ''}`}
            </Button>
            <Button size="sm" variant="secondary" onClick={discardEdits} disabled={saving}>
              <X /> Cancel
            </Button>
          </>
        }
      />

      {importer && (
        <ImportDialog
          key={importer.key}
          open={importer.open}
          onExited={() => setImporter(null)}
          config={config}
          existing={rows}
          saving={saving}
          onClose={() => !saving && closeImporter()}
          onImport={async (imported, mode, fileName) => {
            setSaving(true);
            let result: { added: number; updated: number };
            try {
              result = await importRows(module, imported, mode, fileName);
            } catch (err) {
              setSaving(false);
              toast(err instanceof Error ? err.message : 'Import failed. Please try again.', 'error');
              return;
            }
            const { added, updated } = result;
            setSaving(false);
            closeImporter();
            changeSelection(new Set());
            toast(mode === 'replace' ? `Replaced data with ${added} record(s).` : `Import complete — ${added} added, ${updated} updated.`);
          }}
        />
      )}
    </>
  );
}
