import { AlertTriangle, ArrowRight, CheckCircle2, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { MODULES } from '../../config/modules';
import { useData } from '../../context/DataContext';
import { useAccess } from '../../hooks/useAccess';
import { useReveal } from '../../hooks/useReveal';
import { dataApi, type Overview } from '../../services/dataApi';
import type { ModuleKey, Stat } from '../../types';
import { cn } from '../../utils/format';
import { StatCard } from '../ui/StatCard';
import { Legend, Panel } from './Widgets';

/** One fixed color per workstream, used wherever workstreams sit side by side. */
const WS_COLOR: Record<ModuleKey, string> = { vendor: 'bg-sky-500', contract: 'bg-orange-500', it: 'bg-emerald-500', fpa: 'bg-amber-400' };

const DISPOSITIONS = ['Retain', 'Migrate', 'Replace', 'Consolidate', 'Retire'];
const DISPO_COLOR = ['bg-brand-800', 'bg-brand-600', 'bg-brand-500', 'bg-brand-300', 'bg-brand-200'];
const UNDECIDED = new Set(['tbd', 'not set', '']);

/**
 * Integration overview on the Overall Completeness page: risk flags, disposition progress and sprint
 * workload across workstreams. Counts come from the server for every workstream, so users see the
 * numbers even for workstreams they can't open (without the records behind them).
 */
export function OverallInsights() {
  const { data } = useData();
  const { canAccess } = useAccess();
  const [ov, setOv] = useState<Overview | null>(null);
  const [failed, setFailed] = useState(false);
  const dispo = useReveal<HTMLDivElement>();
  const sprints = useReveal<HTMLDivElement>();

  // Reload whenever the data changes (edits, imports, reset).
  useEffect(() => {
    let live = true;
    dataApi.overview().then((o) => live && (setOv(o), setFailed(false))).catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [data]);

  if (failed && !ov) return <p className="card p-5 text-sm text-slate-500">The integration overview couldn’t be loaded. Refresh the page to try again.</p>;
  if (!ov) return <div className="card h-64 animate-pulse bg-slate-50" aria-label="Loading integration overview" />;

  const flagged = ov.risks.filter((r) => r.count > 0);
  const totalFlags = ov.risks.reduce((t, r) => t + r.count, 0);
  const decided = ov.dispositions.reduce((t, d) => t + d.total - undecidedOf(d.counts), 0);
  const dispoTotal = ov.dispositions.reduce((t, d) => t + d.total, 0);
  const sprintModules = (['vendor', 'contract', 'it'] as ModuleKey[]).filter((k) => ov.sprints.some((s) => s.counts[k]));
  const maxSprint = Math.max(...ov.sprints.map((s) => sprintModules.reduce((t, k) => t + (s.counts[k] ?? 0), 0)), 0);
  const busiest = ov.sprints.reduce<{ sprint: string; total: number } | null>((best, s) => {
    const total = sprintModules.reduce((t, k) => t + (s.counts[k] ?? 0), 0);
    return !best || total > best.total ? { sprint: s.sprint, total } : best;
  }, null);

  const stats: Stat[] = [
    { label: 'Records tracked', value: String(ov.records), hint: 'Across 4 workstreams', tone: 'brand' },
    { label: 'Open risk flags', value: String(totalFlags), hint: `${flagged.length} of ${ov.risks.length} checks need attention`, tone: totalFlags ? 'red' : 'green' },
    { label: 'Dispositions decided', value: `${decided} of ${dispoTotal}`, hint: `${dispoTotal - decided} still TBD (Contract and IT)`, tone: 'blue' },
    { label: 'Edited in the app', value: String(ov.edited), hint: ov.edited ? 'Records changed since loading' : 'Everything matches the spreadsheets', tone: 'amber' },
  ];

  return (
    <section aria-labelledby="integration-overview" className="space-y-4">
      <h2 id="integration-overview" className="font-semibold text-slate-900">Integration overview</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map((s, i) => <StatCard key={s.label} stat={s} animate delay={i * 80} />)}</div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Panel title="Risk register" aside="Biggest first · 0 means no issues">
          <ul className="divide-y divide-slate-100">
            {ov.risks.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5 text-sm">
                {r.count ? <AlertTriangle className="size-4 shrink-0 text-amber-500" aria-hidden /> : <CheckCircle2 className="size-4 shrink-0 text-emerald-500" aria-hidden />}
                <span className="min-w-0 flex-1 text-slate-700">{r.label}</span>
                <span className={cn('w-8 shrink-0 text-right font-semibold tabular-nums', r.count ? 'text-amber-700' : 'text-emerald-700')}>{r.count}</span>
                <WorkstreamTag module={r.module} />
                {canAccess(r.module) ? (
                  <Link to={`/dashboard/${r.module}`} className="rounded-md p-1 text-brand-700 hover:bg-brand-50" aria-label={`Open ${MODULES[r.module].title} dashboard`} title={`Open ${MODULES[r.module].title} dashboard`}>
                    <ArrowRight className="size-4" />
                  </Link>
                ) : (
                  <span className="p-1 text-slate-300" title="No access · ask an admin"><Lock className="size-4" aria-label="No access" /></span>
                )}
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Disposition progress" aside="Records with a decision">
          <div ref={dispo.ref} className="space-y-4">
            {ov.dispositions.map((d, row) => {
              const undecided = undecidedOf(d.counts);
              const other = d.total - undecided - DISPOSITIONS.reduce((t, k) => t + (d.counts[k] ?? 0), 0);
              const parts = [...DISPOSITIONS.map((k, i) => ({ label: k, value: d.counts[k] ?? 0, color: DISPO_COLOR[i]! })), { label: 'Other', value: other, color: 'bg-slate-400' }, { label: 'TBD', value: undecided, color: 'bg-slate-200' }].filter((p) => p.value > 0);
              return (
                <div key={d.module}>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{MODULES[d.module].title}</span>
                    <span className="text-slate-500 tabular-nums">{d.total - undecided} of {d.total} decided</span>
                  </div>
                  <div className="flex h-3.5 gap-0.5 overflow-hidden rounded-md" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}>
                    {parts.map((p, i) => (
                      <div
                        key={p.label}
                        className={cn(p.color, 'transition-[width] duration-[900ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]')}
                        style={{ width: dispo.shown ? `${(p.value / d.total) * 100}%` : 0, transitionDelay: `${row * 150 + i * 70}ms` }}
                        title={`${p.label}: ${p.value}`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
            <Legend items={[...DISPOSITIONS.map((k, i) => ({ label: k, color: DISPO_COLOR[i]! })), { label: 'TBD', color: 'bg-slate-200' }]} />
          </div>
        </Panel>
      </div>

      <Panel title="Records per sprint" aside={busiest ? `Busiest: ${busiest.sprint} (${busiest.total} records)` : undefined}>
        {ov.sprints.length && maxSprint ? (
          <>
            <div className="mb-3"><Legend items={sprintModules.map((k) => ({ label: MODULES[k].title, color: WS_COLOR[k] }))} /></div>
            <div ref={sprints.ref} className="flex h-44 items-end gap-2 border-b border-slate-200">
              {ov.sprints.map((s, n) => {
                const total = sprintModules.reduce((t, k) => t + (s.counts[k] ?? 0), 0);
                return (
                  <div key={s.sprint} className="flex h-full flex-1 flex-col items-center justify-end" title={`${s.sprint}: ${sprintModules.map((k) => `${MODULES[k].title} ${s.counts[k] ?? 0}`).join(', ')}`}>
                    <span className="mb-0.5 text-[11px] text-slate-500 tabular-nums">{total}</span>
                    <div
                      className="flex w-full max-w-8 origin-bottom flex-col-reverse gap-0.5 transition-transform duration-[800ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]"
                      style={{ transform: sprints.shown ? 'scaleY(1)' : 'scaleY(0)', transitionDelay: `${n * 50}ms` }}
                    >
                      {sprintModules.map((k, i) =>
                        s.counts[k] ? <div key={k} className={cn(WS_COLOR[k], i === sprintModules.length - 1 && 'rounded-t')} style={{ height: `${((s.counts[k] ?? 0) / maxSprint) * 140}px` }} /> : null,
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-2 pt-1.5">
              {ov.sprints.map((s) => <span key={s.sprint} className="flex-1 truncate text-center text-[11px] text-slate-500">{s.sprint.replace(/^sprint\s*/i, 'S')}</span>)}
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-400">No sprints assigned yet</p>
        )}
      </Panel>
    </section>
  );
}

function undecidedOf(counts: Record<string, number>) {
  return Object.entries(counts).reduce((t, [k, n]) => t + (UNDECIDED.has(k.trim().toLowerCase()) ? n : 0), 0);
}

function WorkstreamTag({ module }: { module: ModuleKey }) {
  return (
    <span className="inline-flex w-20 shrink-0 items-center gap-1.5 text-xs text-slate-500">
      <span className={cn('size-2 rounded-sm', WS_COLOR[module])} /> {MODULES[module].title}
    </span>
  );
}
