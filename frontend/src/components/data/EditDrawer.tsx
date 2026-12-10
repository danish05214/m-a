import { useMemo, useState, type ReactNode } from 'react';
import type { ColumnDef, ModuleConfig, Row } from '../../types';
import { cn, formatCell, isChecked } from '../../utils/format';
import { ChevronDown, Lock, Undo2 } from 'lucide-react';
import { Button } from '../ui/Button';
import { Select } from '../ui/Select';
import { Overlay } from '../ui/Overlay';
import { Tooltip } from '../ui/Tooltip';

interface EditDrawerProps {
  config: ModuleConfig;
  rows: Row[];
  onSave: (rows: Row[], bulk: boolean) => void;
  onClose: () => void;
  saving?: boolean;
  open?: boolean;
  onExited?: () => void;
}

/** Old value(s) of a field, used for the "Was …" hint and the review list. */
interface Change {
  col: ColumnDef;
  /** Distinct previous values across the records being edited (one entry for single edit). */
  oldValues: string[];
  newValue: string;
}

const norm = (v: string | undefined) => (v ?? '').trim();
/** Equal after trimming; numbers compare numerically so "76000" and "76000.00" don't count as a change. */
const same = (col: ColumnDef, a: string, b: string) => {
  if (a === b) return true;
  const numeric = col.currency || col.type === 'number';
  return numeric && a !== '' && b !== '' && !Number.isNaN(Number(a)) && Number(a) === Number(b);
};

/**
 * One row  → full edit form, pre-filled and validated.
 * Many rows → bulk edit: only fields you fill in are applied to every selected record.
 * Changed fields are highlighted and show their previous value with a per-field undo.
 */
export function EditDrawer({ config, rows, onSave, onClose, saving = false, open = true, onExited }: EditDrawerProps) {
  const single = rows.length === 1;
  const first = rows[0]!;
  const blank = (): Row => Object.fromEntries(config.columns.map((c) => [c.key, '']));
  const initial = (): Row => (single ? { ...first } : blank());
  const [form, setForm] = useState<Row>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reviewOpen, setReviewOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const fields = useMemo(() => config.columns.filter((c) => single || c.key !== config.idKey), [config, single]);

  const changes = useMemo(() => {
    const map = new Map<string, Change>();
    for (const c of fields) {
      if (single && c.key === config.idKey) continue;
      const next = norm(form[c.key]);
      if (single) {
        const prev = norm(first[c.key]);
        if (!same(c, prev, next)) map.set(c.key, { col: c, oldValues: [prev], newValue: next });
      } else if (next) {
        // Bulk: blank means "keep existing". Only a change if at least one record actually differs.
        if (rows.some((r) => !same(c, norm(r[c.key]), next))) {
          map.set(c.key, { col: c, oldValues: [...new Set(rows.map((r) => norm(r[c.key])))], newValue: next });
        }
      }
    }
    return map;
  }, [form, fields, rows, first, single, config.idKey]);
  const dirty = changes.size > 0;

  const set = (key: string, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: '', _form: '' }));
    setConfirmDiscard(false);
  };
  const undo = (key: string) => set(key, single ? first[key] ?? '' : '');

  const requestClose = () => {
    if (saving) return;
    if (dirty && !confirmDiscard) setConfirmDiscard(true);
    else onClose();
  };

  const save = () => {
    const errs: Record<string, string> = {};
    for (const c of config.columns) {
      const v = norm(form[c.key]);
      if (single && c.required && !v) errs[c.key] = `${c.label} is required`;
      if (v && c.type === 'number' && Number.isNaN(Number(v))) errs[c.key] = 'Must be a number';
    }
    const bulkChanges = Object.fromEntries(
      config.columns.filter((c) => c.key !== config.idKey && norm(form[c.key])).map((c) => [c.key, norm(form[c.key])]),
    );
    if (!single && Object.keys(bulkChanges).length === 0) errs._form = 'Fill in at least one field to apply to the selected records.';
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;

    if (single) onSave([Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()]))], false);
    else onSave(rows.map((r) => ({ ...r, ...bulkChanges })), true);
  };

  const plural = (n: number) => `${n} unsaved change${n === 1 ? '' : 's'}`;

  const footer = confirmDiscard ? (
    <div className="flex w-full flex-wrap items-center gap-2" role="alert">
      <span className="mr-auto text-sm text-slate-700">Discard {plural(changes.size)}?</span>
      <Button variant="secondary" onClick={() => setConfirmDiscard(false)}>Keep editing</Button>
      <Button variant="danger" onClick={onClose}>Discard</Button>
    </div>
  ) : (
    <div className="flex w-full flex-col gap-3">
      {dirty && reviewOpen && <ReviewList changes={[...changes.values()]} bulk={!single} />}
      <div className="flex flex-wrap items-center gap-2">
        {dirty ? (
          <span className="mr-auto flex items-center gap-2 text-sm">
            <span className="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
            <span className="font-medium text-amber-700">{plural(changes.size)}</span>
            <button
              type="button"
              onClick={() => setReviewOpen((o) => !o)}
              aria-expanded={reviewOpen}
              className="inline-flex items-center gap-0.5 text-brand-700 hover:underline"
            >
              {reviewOpen ? 'Hide' : 'Review'}
              <ChevronDown className={cn('size-3.5 transition-transform', !reviewOpen && 'rotate-180')} />
            </button>
          </span>
        ) : (
          <span className="mr-auto" />
        )}
        <Button variant="secondary" onClick={requestClose} disabled={saving}>Cancel</Button>
        <Button onClick={save} loading={saving}>
          {saving ? 'Saving…' : single ? 'Save changes' : `Apply to ${rows.length} records`}
        </Button>
      </div>
    </div>
  );

  return (
    <Overlay
      variant="drawer"
      open={open}
      onExited={onExited}
      title={single ? `Edit ${config.title.toLowerCase()} record` : `Bulk edit ${rows.length} records`}
      description={single ? `${first[config.idKey]} · ${first[config.nameKey] ?? ''}` : 'Only the fields you fill in will be changed on every selected record.'}
      onClose={requestClose}
      footer={footer}
    >
      {errors._form && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">{errors._form}</div>}
      <form
        aria-busy={saving}
        className={cn('grid grid-cols-1 gap-x-4 gap-y-5 transition-opacity sm:grid-cols-2', saving && 'pointer-events-none opacity-60')}
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {fields.map((c) => (
          <Field
            key={c.key}
            col={c}
            value={form[c.key] ?? ''}
            onChange={(v) => set(c.key, v)}
            error={errors[c.key]}
            readOnly={single && c.key === config.idKey}
            bulk={!single}
            change={changes.get(c.key)}
            rows={rows}
            idKey={config.idKey}
            onUndo={() => undo(c.key)}
          />
        ))}
        <button type="submit" hidden />
      </form>
    </Overlay>
  );
}

/** Formatted value for display; empty shows as an italic "empty". */
function Display({ col, value }: { col: ColumnDef; value: string }) {
  return value ? <>{formatCell(col, value)}</> : <em className="not-italic text-slate-400">empty</em>;
}

/** "Was $76,000" — or, in bulk edit with mixed values, "Was 3 different values" with a per-record tooltip. */
function OldValue({ change, rows, idKey }: { change: Change; rows: Row[]; idKey: string }) {
  const { col, oldValues } = change;
  if (oldValues.length === 1) {
    return <s className="decoration-slate-400 text-slate-500"><Display col={col} value={oldValues[0]!} /></s>;
  }
  const list = (
    <span className="block max-h-56 space-y-0.5 overflow-hidden">
      {rows.slice(0, 12).map((r) => (
        <span key={r[idKey]} className="flex justify-between gap-4">
          <span className="font-mono text-brand-200">{r[idKey]}</span>
          <span>{norm(r[col.key]) ? formatCell(col, norm(r[col.key])) : '—'}</span>
        </span>
      ))}
      {rows.length > 12 && <span className="block text-brand-200">+{rows.length - 12} more</span>}
    </span>
  );
  return (
    <Tooltip label={list} side="top" inline>
      <button type="button" className="cursor-help text-slate-600 underline decoration-dotted underline-offset-2">
        {oldValues.length} different values
      </button>
    </Tooltip>
  );
}

function ReviewList({ changes, bulk }: { changes: Change[]; bulk: boolean }) {
  return (
    <div className="animate-fade-in max-h-48 overflow-y-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-slate-50 text-xs font-semibold tracking-wide text-slate-500 uppercase">
          <tr>
            <th className="px-3 py-2 text-left">Field</th>
            <th className="px-3 py-2 text-left">Old</th>
            <th className="px-3 py-2 text-left">New</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {changes.map(({ col, oldValues, newValue }) => (
            <tr key={col.key}>
              <td className="px-3 py-2 font-medium text-slate-700">{col.label}</td>
              <td className="px-3 py-2 text-slate-500">
                {oldValues.length === 1 ? <s className="decoration-slate-400"><Display col={col} value={oldValues[0]!} /></s> : `${oldValues.length} different values`}
              </td>
              <td className="px-3 py-2 font-medium text-slate-900"><Display col={col} value={newValue} /></td>
            </tr>
          ))}
        </tbody>
      </table>
      {bulk && <p className="border-t border-slate-100 px-3 py-2 text-xs text-slate-500">Applied to every selected record.</p>}
    </div>
  );
}

interface FieldProps {
  col: ColumnDef;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  readOnly?: boolean;
  bulk: boolean;
  change?: Change;
  rows: Row[];
  idKey: string;
  onUndo: () => void;
}

function Field({ col, value, onChange, error, readOnly, bulk, change, rows, idKey, onUndo }: FieldProps) {
  const id = `field-${col.key}`;
  const changed = !!change && !error;
  const hintId = changed ? `${id}-was` : undefined;
  const describedBy = [error && `${id}-err`, hintId].filter(Boolean).join(' ') || undefined;
  const cls = cn('input', error && 'border-red-400 focus:border-red-400 focus:ring-red-100', changed && 'border-amber-400 bg-amber-50/60');
  const common = { id, value, disabled: readOnly, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy };
  const placeholder = bulk ? 'Keep existing' : undefined;

  let input: ReactNode;
  if (col.type === 'checkbox' && !bulk) {
    input = (
      <label className={cn('flex h-10 items-center gap-2 text-sm text-slate-700', readOnly ? 'cursor-not-allowed' : 'cursor-pointer')}>
        <input
          id={id}
          type="checkbox"
          className={cn('size-4 accent-brand-600', changed && 'outline-2 outline-offset-2 outline-amber-400')}
          checked={isChecked(value)}
          disabled={readOnly}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.checked ? 'Yes' : 'No')}
        />
        {isChecked(value) ? 'Yes' : 'No'}
      </label>
    );
  } else if (col.type === 'select' || col.type === 'checkbox') {
    // A checkbox in bulk edit is a Yes / No choice, so "Keep existing" stays possible.
    const opts = col.type === 'checkbox' ? ['Yes', 'No'] : [...(col.options ?? [])];
    if (value && !opts.includes(value)) opts.push(value); // keep non-standard imported values selectable
    input = (
      <Select
        id={id}
        value={value}
        onChange={onChange}
        options={bulk ? [{ value: '', label: 'Keep existing' }, ...opts] : opts}
        placeholder={bulk ? 'Keep existing' : 'Select…'}
        invalid={!!error}
        aria-describedby={describedBy}
        withTone={col.badge}
        className={changed ? 'border-amber-400! bg-amber-50/60!' : undefined}
      />
    );
  } else if (readOnly) {
    input = (
      <div className="relative">
        <input {...common} className={cn(cls, 'pr-9')} type="text" readOnly />
        <Lock className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      </div>
    );
  } else if (col.type === 'textarea') {
    input = <textarea {...common} rows={3} className={cn(cls, 'h-auto py-2')} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />;
  } else {
    input = (
      <div className="relative">
        {col.currency && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-400">$</span>}
        <input
          {...common}
          className={cn(cls, col.currency && 'pl-7')}
          type={col.type === 'date' ? 'date' : col.type === 'number' ? 'number' : 'text'}
          inputMode={col.type === 'number' ? 'decimal' : undefined}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  }

  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', col.type === 'textarea' && 'sm:col-span-2')}>
      {/* Single-line labels keep every input in a row on the same baseline. */}
      <label htmlFor={id} className="flex min-w-0 items-center gap-1 text-sm font-medium whitespace-nowrap text-slate-700">
        <span className="truncate">{col.label}</span>
        {col.required && !bulk && <span className="text-red-500">*</span>}
        {changed && <span className="ml-1 size-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />}
        {changed && <span className="sr-only">(changed)</span>}
        {readOnly && <span className="sr-only">(read-only)</span>}
      </label>
      {input}
      {error && <p id={`${id}-err`} className="text-xs text-red-600">{error}</p>}
      {changed && (
        <p id={hintId} className="animate-fade-in flex min-w-0 items-center justify-between gap-2 text-xs text-slate-500">
          <span className="min-w-0 truncate">
            Was <OldValue change={change} rows={rows} idKey={idKey} />
          </span>
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex shrink-0 items-center gap-1 rounded text-brand-700 hover:underline"
            aria-label={`Undo change to ${col.label}`}
          >
            <Undo2 className="size-3.5" aria-hidden="true" /> Undo
          </button>
        </p>
      )}
    </div>
  );
}
