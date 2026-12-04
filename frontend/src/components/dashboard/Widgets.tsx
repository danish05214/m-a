import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useReveal } from '../../hooks/useReveal';
import { cn } from '../../utils/format';

/**
 * Building blocks for the dashboards (Tailwind, brand purple). Each one animates in the first time it
 * scrolls into view: panels fade up, bars grow from 0, columns rise from the baseline (see useReveal).
 */

/** Grow animation: bars start at 0 and ease to their size, one after another. */
const GROW = 'transition-[width] duration-[900ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]';
const RISE = 'origin-bottom transition-transform duration-[800ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]';
const stagger = (i: number, step = 60) => ({ transitionDelay: `${i * step}ms` });

export function Panel({ title, aside, children, className, delay = 0 }: { title: string; aside?: ReactNode; children: ReactNode; className?: string; delay?: number }) {
  const { ref, shown } = useReveal<HTMLElement>();
  return (
    <section ref={ref} style={{ animationDelay: `${delay}ms` }} className={cn('card p-5', shown ? 'animate-fade-up' : 'opacity-0', className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
        {aside && <div className="text-xs text-slate-500">{aside}</div>}
      </div>
      {children}
    </section>
  );
}

export const SHADES = ['bg-brand-800', 'bg-brand-600', 'bg-brand-500', 'bg-brand-400', 'bg-brand-300', 'bg-brand-200', 'bg-slate-300'];

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
      {items.map((i) => (
        <span key={i.label} className="inline-flex items-center gap-1.5">
          <span className={cn('size-2.5 rounded-sm', i.color)} /> {i.label}
        </span>
      ))}
    </div>
  );
}

/** Horizontal bars, one per item, scaled to the largest value. */
export function BarList({ items, format = String, color = 'bg-brand-500', empty = 'No data yet' }: {
  items: { label: string; value: number; note?: string; color?: string }[];
  format?: (n: number) => string;
  color?: string;
  empty?: string;
}) {
  const { ref, shown } = useReveal<HTMLUListElement>();
  const max = Math.max(...items.map((i) => i.value), 0);
  if (!items.length || max === 0) return <p className="text-sm text-slate-400">{empty}</p>;
  return (
    <ul ref={ref} className="space-y-2.5">
      {items.map((i, n) => (
        <li key={i.label}>
          <div className="mb-1 flex justify-between gap-3 text-xs">
            <span className="truncate text-slate-600">{i.label}{i.note && <span className="text-slate-400"> · {i.note}</span>}</span>
            <span className="shrink-0 font-medium text-slate-800 tabular-nums">{format(i.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div className={cn('h-2 rounded-full', GROW, i.color ?? color)} style={{ width: shown && i.value > 0 ? `${Math.max((i.value / max) * 100, 1.5)}%` : 0, ...stagger(n) }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** One bar split into parts (part-to-whole), with a legend underneath. */
export function SplitBar({ parts, format }: { parts: { label: string; value: number }[]; format?: (n: number) => string }) {
  const { ref, shown: visible } = useReveal<HTMLDivElement>();
  const total = parts.reduce((t, p) => t + p.value, 0);
  if (!total) return <p className="text-sm text-slate-400">No data yet</p>;
  const shown = parts.filter((p) => p.value > 0);
  return (
    <div ref={ref}>
      <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-md" role="img" aria-label={shown.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(', ')}>
        {shown.map((p, i) => (
          <div key={p.label} title={`${p.label}: ${format ? format(p.value) : p.value}`} className={cn(SHADES[i % SHADES.length], GROW)} style={{ width: visible ? `${(p.value / total) * 100}%` : 0, ...stagger(i, 90) }} />
        ))}
      </div>
      <div className="mt-2.5">
        <Legend items={shown.map((p, i) => ({ label: `${p.label} ${format ? format(p.value) : p.value} (${Math.round((p.value / total) * 100)}%)`, color: SHADES[i % SHADES.length]! }))} />
      </div>
    </div>
  );
}

/** Small tiles in a row (e.g. a status pipeline), optionally shaded by value. */
export function Tiles({ items, cols = 'sm:grid-cols-5', heat = false }: {
  items: { label: string; value: string; note?: string; weight?: number }[];
  cols?: string;
  heat?: boolean;
}) {
  const { ref, shown } = useReveal<HTMLDivElement>();
  const max = Math.max(...items.map((i) => i.weight ?? 0), 0);
  const shade = (w = 0) => {
    if (!heat || !max) return 'bg-slate-50';
    const r = w / max;
    return r > 0.85 ? 'bg-brand-200' : r > 0.65 ? 'bg-brand-100' : 'bg-brand-50';
  };
  return (
    <div ref={ref} className={cn('grid grid-cols-2 gap-2.5', cols)}>
      {items.map((i, n) => (
        <div key={i.label} style={{ animationDelay: `${n * 60}ms` }} className={cn('rounded-xl px-3 py-2.5', shade(i.weight), shown ? 'animate-fade-up' : 'opacity-0')}>
          <p className="truncate text-xs text-slate-500">{i.label}</p>
          <p className="text-xl font-semibold text-slate-900 tabular-nums">{i.value}</p>
          {i.note && <p className="text-xs text-slate-500 tabular-nums">{i.note}</p>}
        </div>
      ))}
    </div>
  );
}

/** Pass/fail checks: a count of 0 is good. */
export function CheckList({ items }: { items: { label: string; count: number; hint?: string }[] }) {
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((i) => (
        <li key={i.label} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <span className="flex min-w-0 items-start gap-2.5">
            {i.count ? <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" aria-hidden />}
            <span className="min-w-0">
              <span className="text-slate-700">{i.label}</span>
              {i.hint && <span className="block text-xs text-slate-400">{i.hint}</span>}
            </span>
          </span>
          <span className={cn('shrink-0 font-semibold tabular-nums', i.count ? 'text-amber-700' : 'text-emerald-700')}>{i.count}</span>
        </li>
      ))}
    </ul>
  );
}

/** Grouped columns (e.g. per year), two series side by side. */
export function PairColumns({ groups, series }: { groups: { label: string; a: number; b: number }[]; series: [string, string] }) {
  const { ref, shown } = useReveal<HTMLDivElement>();
  const max = Math.max(...groups.flatMap((g) => [g.a, g.b]), 0);
  if (!groups.length || !max) return <p className="text-sm text-slate-400">No dates yet</p>;
  return (
    <div ref={ref}>
      <div className="mb-3"><Legend items={[{ label: series[0], color: 'bg-brand-600' }, { label: series[1], color: 'bg-brand-300' }]} /></div>
      <div className="flex h-40 items-end gap-4 border-b border-slate-200 px-1">
        {groups.map((g, n) => (
          <div key={g.label} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex h-32 items-end gap-1">
              {[{ v: g.a, c: 'bg-brand-600', n: series[0] }, { v: g.b, c: 'bg-brand-300', n: series[1] }].map((s) => (
                <div key={s.n} className="flex w-6 flex-col items-center justify-end" title={`${g.label} · ${s.n}: ${s.v}`}>
                  {s.v > 0 && <span className="mb-0.5 text-[11px] text-slate-500 tabular-nums">{s.v}</span>}
                  <div className={cn('w-full rounded-t', RISE, s.c)} style={{ height: `${(s.v / max) * 100}px`, transform: shown ? 'scaleY(1)' : 'scaleY(0)', ...stagger(n, 90) }} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-4 px-1 pt-1.5">
        {groups.map((g) => <span key={g.label} className="flex-1 text-center text-xs text-slate-500">{g.label}</span>)}
      </div>
    </div>
  );
}

/** Budget-style bars: a light track for the total and a dark fill for the part. */
export function ProgressList({ items, format }: { items: { label: string; total: number; part: number }[]; format: (n: number) => string }) {
  const { ref, shown } = useReveal<HTMLUListElement>();
  const max = Math.max(...items.map((i) => i.total), 0);
  if (!items.length || !max) return <p className="text-sm text-slate-400">No data yet</p>;
  return (
    <ul ref={ref} className="space-y-3">
      {items.map((i, n) => (
        <li key={i.label}>
          <div className="mb-1 flex justify-between gap-3 text-xs">
            <span className="text-slate-600">{i.label}</span>
            <span className="text-slate-500 tabular-nums"><span className="font-medium text-slate-800">{format(i.part)}</span> of {format(i.total)}</span>
          </div>
          <div className="relative h-2.5 rounded-full bg-slate-100">
            <div className={cn('absolute inset-y-0 left-0 rounded-full bg-brand-200', GROW)} style={{ width: shown ? `${(i.total / max) * 100}%` : 0, ...stagger(n) }} />
            <div className={cn('absolute inset-y-0 left-0 rounded-full bg-brand-600', GROW)} style={{ width: shown ? `${(Math.min(i.part, i.total * 1.5) / max) * 100}%` : 0, transitionDelay: `${n * 60 + 200}ms` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
