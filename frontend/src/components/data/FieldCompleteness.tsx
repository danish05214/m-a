import { Check, ChevronDown, CircleDashed, ListChecks } from 'lucide-react';
import { useState } from 'react';
import type { ModuleConfig, Row } from '../../types';
import { actionsFor, BAND_BAR, BAND_STROKE, BAND_TEXT, bandFor, formatPct, moduleCompleteness, type FieldStat } from '../../utils/completeness';
import { useReveal } from '../../hooks/useReveal';
import { cn } from '../../utils/format';
import { Ring } from '../ui/Ring';

interface Props {
  config: ModuleConfig;
  rows: Row[];
  /** Field currently used to filter the table to blank records. */
  activeField?: string;
  onPickField: (key: string) => void;
}

const COLLAPSED_COUNT = 8;

/**
 * Data completeness for one workstream.
 * `bars` (default): every field as a bar, weakest first.
 * `checklist`: fields grouped into the requests you'd make to fill them (used where most fields are still empty).
 * Clicking a field filters the table below to the records missing it.
 */
export function FieldCompleteness({ config, rows, activeField, onPickField }: Props) {
  const stats = moduleCompleteness(config, rows);
  const actions = actionsFor(config, rows).slice(0, 3);
  const band = bandFor(stats.pct);
  const view = config.completeness?.view ?? 'bars';

  return (
    <section className="card mb-6 grid gap-6 p-5 lg:grid-cols-[280px_minmax(0,1fr)]" aria-labelledby={`${config.key}-completeness`}>
      {/* Summary */}
      <div className="flex flex-col gap-5 lg:border-r lg:border-slate-100 lg:pr-6">
        <div className="flex items-center gap-4">
          <Ring pct={stats.pct} color={BAND_STROKE[band]} size={76} label={`${formatPct(stats.pct)} complete`} />
          <div>
            <h2 id={`${config.key}-completeness`} className="text-sm font-medium text-slate-500">{config.title} completeness</h2>
            <p className={cn('text-3xl font-bold tracking-tight tabular-nums', BAND_TEXT[band])}>{formatPct(stats.pct)}</p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <dt className="text-xs text-slate-500">Records</dt>
            <dd className="text-lg font-semibold tabular-nums">{stats.records}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5">
            <dt className="text-xs text-slate-500">Missing identifiers</dt>
            <dd className={cn('text-lg font-semibold tabular-nums', stats.missingIdRows > 0 && 'text-red-700')}>{stats.missingIdRows}</dd>
          </div>
        </dl>
        {actions.length > 0 && (
          <div>
            <h3 className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">Top fixes</h3>
            <ul className="space-y-1.5">
              {actions.map((a) => (
                <li key={a.field}>
                  <button
                    onClick={() => onPickField(a.field)}
                    className={cn(
                      'flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-brand-50',
                      activeField === a.field && 'bg-brand-50 ring-1 ring-brand-200',
                    )}
                  >
                    <span className="mt-0.5 min-w-9 rounded-md bg-red-50 px-1.5 text-center text-xs font-semibold text-red-700 tabular-nums">{a.count}</span>
                    <span className="text-slate-700">{a.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Fields */}
      <div className="min-w-0">
        {view === 'checklist' ? (
          <Checklist config={config} fields={stats.fields} activeField={activeField} onPickField={onPickField} />
        ) : (
          <Bars fields={stats.fields} activeField={activeField} onPickField={onPickField} />
        )}
      </div>
    </section>
  );
}

function Bars({ fields, activeField, onPickField }: { fields: FieldStat[]; activeField?: string; onPickField: (k: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? fields : fields.slice(0, COLLAPSED_COUNT);
  const reveal = useReveal<HTMLUListElement>();
  return (
    <>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold text-slate-900">Field completeness</h3>
        <p className="text-xs text-slate-500">Weakest first · click a field to show the records missing it</p>
      </div>
      <ul ref={reveal.ref} className="space-y-1">
        {shown.map((f, n) => {
          const band = bandFor(f.pct);
          return (
            <li key={f.key}>
              <button
                onClick={() => onPickField(f.key)}
                disabled={f.blank === 0}
                aria-pressed={activeField === f.key}
                className={cn(
                  'grid w-full grid-cols-[minmax(110px,190px)_minmax(0,1fr)_52px_78px] items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition-colors',
                  'enabled:cursor-pointer enabled:hover:bg-slate-50 disabled:cursor-default',
                  activeField === f.key && 'bg-brand-50 ring-1 ring-brand-200',
                )}
              >
                <span className="truncate text-slate-700" title={f.label}>{f.label}</span>
                <span className="h-2 overflow-hidden rounded-full bg-slate-100">
                  <span
                    className={cn('block h-full rounded-full transition-[width] duration-[900ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]', BAND_BAR[band])}
                    style={{ width: reveal.shown ? `${f.pct}%` : 0, transitionDelay: n < COLLAPSED_COUNT ? `${n * 50}ms` : '0ms' }}
                  />
                </span>
                <span className={cn('text-right font-semibold tabular-nums', BAND_TEXT[band])}>{formatPct(f.pct)}</span>
                <span className="text-right text-xs text-slate-500 tabular-nums">{f.blank ? `${f.blank} blank` : 'Complete'}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {fields.length > COLLAPSED_COUNT && (
        <button onClick={() => setExpanded((e) => !e)} className="mt-2 inline-flex items-center gap-1 px-2 text-sm font-medium text-brand-700 hover:underline">
          {expanded ? 'Show fewer' : `Show all ${fields.length} fields`}
          <ChevronDown className={cn('size-4 transition-transform', expanded && 'rotate-180')} />
        </button>
      )}
    </>
  );
}

function Checklist({ config, fields, activeField, onPickField }: { config: ModuleConfig; fields: FieldStat[]; activeField?: string; onPickField: (k: string) => void }) {
  const byKey = new Map(fields.map((f) => [f.key, f]));
  const groups = (config.completeness?.groups ?? []).map((g) => {
    const items = g.fields.map((k) => byKey.get(k)).filter((f): f is FieldStat => !!f);
    const pct = items.length ? items.reduce((t, f) => t + f.pct, 0) / items.length : 0;
    return { ...g, items, pct };
  });
  const started = groups.filter((g) => g.pct > 0).length;
  const done = groups.filter((g) => g.items.every((f) => f.blank === 0)).length;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold text-slate-900"><ListChecks className="size-4 text-brand-600" /> Collection checklist</h3>
        <p className="text-xs text-slate-500">{done} of {groups.length} groups complete · {started} started · click a field to show the records missing it</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map((g) => {
          const band = bandFor(g.pct);
          return (
            <div key={g.title} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="font-semibold text-slate-900">{g.title}</h4>
                <span className={cn('text-sm font-semibold tabular-nums', BAND_TEXT[band])}>{formatPct(g.pct)}</span>
              </div>
              {g.hint && <p className="mt-0.5 text-xs text-slate-500">{g.hint}</p>}
              <ul className="mt-3 space-y-1">
                {g.items.map((f) => (
                  <li key={f.key}>
                    <button
                      onClick={() => onPickField(f.key)}
                      disabled={f.blank === 0}
                      aria-pressed={activeField === f.key}
                      className={cn(
                        'flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left text-sm transition-colors enabled:hover:bg-slate-50',
                        activeField === f.key && 'bg-brand-50 ring-1 ring-brand-200',
                      )}
                    >
                      {f.blank === 0 ? (
                        <Check className="size-4 shrink-0 text-emerald-600" aria-label="Complete" />
                      ) : (
                        <CircleDashed className={cn('size-4 shrink-0', f.filled === 0 ? 'text-red-600' : 'text-amber-600')} aria-label={f.filled === 0 ? 'Not started' : 'In progress'} />
                      )}
                      <span className={cn('flex-1 truncate', f.blank === 0 ? 'text-slate-500' : 'text-slate-800')}>{f.label}</span>
                      <span className="text-xs text-slate-500 tabular-nums">{f.blank ? `${f.blank} missing` : 'Done'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </>
  );
}
