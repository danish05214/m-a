import { CircleAlert, Download, FileSpreadsheet, Info, TriangleAlert, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import type { ImportMode, ModuleConfig, Row } from '../../types';
import { downloadText, normalizeHeader, parseCSV, toCSV } from '../../utils/csv';
import { cn, formatCell } from '../../utils/format';
import { Button } from '../ui/Button';
import { Overlay } from '../ui/Overlay';

interface ImportDialogProps {
  config: ModuleConfig;
  existing: Row[];
  onImport: (rows: Row[], mode: ImportMode, fileName: string) => void;
  onClose: () => void;
  saving?: boolean;
  open?: boolean;
  onExited?: () => void;
}

interface Parsed { rows: Row[]; skipped: number; ignored: string[]; warnings: string[] }

const MAX_BYTES = 5 * 1024 * 1024;

export function ImportDialog({ config, existing, onImport, onClose, saving = false, open = true, onExited }: ImportDialogProps) {
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<ImportMode>('upsert');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const existingIds = new Set(existing.map((r) => r[config.idKey]));
  const newCount = parsed?.rows.filter((r) => !existingIds.has(r[config.idKey])).length ?? 0;
  const updateCount = (parsed?.rows.length ?? 0) - newCount;

  const handleFile = async (f: File | undefined) => {
    setError('');
    setParsed(null);
    if (!f) return;
    setFile({ name: f.name, size: f.size });
    if (!/\.csv$/i.test(f.name)) return setError('Please choose a .csv file.');
    if (f.size > MAX_BYTES) return setError('File is larger than 5 MB.');

    const matrix = parseCSV(await f.text());
    if (matrix.length < 2) return setError('The file has a header but no data rows.');

    const lookup = new Map<string, string>();
    for (const c of config.columns) {
      lookup.set(normalizeHeader(c.label), c.key);
      lookup.set(normalizeHeader(c.key), c.key);
    }
    const headers = matrix[0]!;
    const mapping = headers.map((h) => lookup.get(normalizeHeader(h)));
    if (!mapping.includes(config.idKey)) {
      const label = config.columns.find((c) => c.key === config.idKey)?.label;
      return setError(`Required column “${label}” was not found in the header row.`);
    }

    const rows: Row[] = [];
    const seen = new Set<string>();
    const warnings: string[] = [];
    let skipped = 0;
    matrix.slice(1).forEach((cells, idx) => {
      const row: Row = Object.fromEntries(config.columns.map((c) => [c.key, '']));
      mapping.forEach((key, i) => { if (key) row[key] = (cells[i] ?? '').trim(); });
      const id = row[config.idKey]!;
      if (!id || seen.has(id)) return void skipped++;
      seen.add(id);
      for (const c of config.columns) {
        const v = row[c.key]!;
        if (!v) continue;
        if (c.type === 'select' && c.options && !c.options.includes(v)) warnings.push(`Line ${idx + 2}: “${v}” is not a standard ${c.label} value.`);
        if (c.type === 'number' && Number.isNaN(Number(v))) warnings.push(`Line ${idx + 2}: ${c.label} “${v}” is not a number.`);
      }
      rows.push(row);
    });
    if (!rows.length) return setError('No valid rows found — every row is missing an ID or is a duplicate.');
    setParsed({ rows, skipped, ignored: headers.filter((h, i) => !mapping[i] && h.trim()), warnings });
  };

  const downloadTemplate = () => {
    const sample = existing[0];
    const lines = [config.columns.map((c) => c.label)];
    if (sample) lines.push(config.columns.map((c) => sample[c.key] ?? ''));
    downloadText(`${config.key}-import-template.csv`, toCSV(lines));
  };

  return (
    <Overlay
      open={open}
      onExited={onExited}
      title={`Import ${config.title} records`}
      description="Upload a CSV. Columns are matched by header name."
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button disabled={!parsed} loading={saving} onClick={() => parsed && file && onImport(parsed.rows, mode, file.name)}>
            <Upload /> {saving ? 'Importing…' : `Import ${parsed ? `${parsed.rows.length} rows` : ''}`}
          </Button>
        </>
      }
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), inputRef.current?.click())}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); void handleFile(e.dataTransfer.files[0]); }}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors',
          dragging ? 'border-brand-400 bg-brand-50' : 'border-slate-200 bg-slate-50/60 hover:border-brand-300 hover:bg-brand-50/50',
        )}
      >
        <span className="grid size-11 place-items-center rounded-full bg-white text-brand-600 shadow-sm ring-1 ring-slate-200">
          {file ? <FileSpreadsheet className="size-5" /> : <Upload className="size-5" />}
        </span>
        {file ? (
          <p className="text-sm"><span className="font-medium text-slate-800">{file.name}</span> <span className="text-slate-500">· {(file.size / 1024).toFixed(1)} KB · click to change</span></p>
        ) : (
          <p className="text-sm text-slate-600"><span className="font-semibold text-brand-700">Click to upload</span> or drag and drop<br /><span className="text-xs text-slate-500">CSV up to 5 MB</span></p>
        )}
        <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = ''; }} />
      </div>

      <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <button onClick={downloadTemplate} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline">
          <Download className="size-4" /> Download template
        </button>
        <div className="inline-flex rounded-lg bg-slate-100 p-1 text-sm" role="radiogroup" aria-label="Import mode">
          {([['upsert', 'Add & update'], ['replace', 'Replace all']] as const).map(([m, label]) => (
            <button
              key={m}
              role="radio"
              aria-checked={mode === m}
              onClick={() => setMode(m)}
              className={cn('rounded-md px-3 py-1.5 font-medium transition', mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800')}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mt-4 flex gap-2 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
          <CircleAlert className="mt-px size-4 shrink-0" /> {error}
        </div>
      )}

      {parsed && (
        <div className="mt-4 space-y-3">
          <div className="flex gap-2 rounded-lg bg-brand-50 px-3 py-2.5 text-sm text-brand-900 ring-1 ring-brand-100">
            <Info className="mt-px size-4 shrink-0" />
            <p>
              {mode === 'replace'
                ? <>All <b>{existing.length}</b> existing records will be replaced by <b>{parsed.rows.length}</b> rows.</>
                : <><b>{newCount}</b> new record(s) will be added and <b>{updateCount}</b> existing record(s) updated.</>}
              {parsed.skipped > 0 && ` ${parsed.skipped} row(s) skipped (missing or duplicate ID).`}
              {parsed.ignored.length > 0 && ` Ignored columns: ${parsed.ignored.join(', ')}.`}
            </p>
          </div>
          {parsed.warnings.length > 0 && (
            <div className="flex gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              <TriangleAlert className="mt-px size-4 shrink-0" />
              <div>
                <p className="font-medium">{parsed.warnings.length} warning(s) — values will still be imported</p>
                <ul className="mt-1 list-disc pl-4">
                  {parsed.warnings.slice(0, 4).map((w) => <li key={w}>{w}</li>)}
                  {parsed.warnings.length > 4 && <li>…and {parsed.warnings.length - 4} more</li>}
                </ul>
              </div>
            </div>
          )}
          <div>
            <p className="mb-1.5 text-xs font-medium tracking-wide text-slate-500 uppercase">Preview · first 5 rows</p>
            <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-left text-slate-500">
                  <tr>{config.columns.map((c) => <th key={c.key} className="px-3 py-2 font-semibold whitespace-nowrap">{c.label}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsed.rows.slice(0, 5).map((r) => (
                    <tr key={r[config.idKey]}>
                      {config.columns.map((c) => <td key={c.key} className="max-w-48 truncate px-3 py-2 text-slate-700">{formatCell(c, r[c.key])}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </Overlay>
  );
}
