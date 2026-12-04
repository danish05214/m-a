import { ArrowRight, Gauge, Lock, RotateCcw } from 'lucide-react';
import { Link } from 'react-router';
import { OverallInsights } from '../components/dashboard/OverallInsights';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { AnimatedValue } from '../components/ui/AnimatedValue';
import { Ring } from '../components/ui/Ring';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { useCurrentUser } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { useAccess } from '../hooks/useAccess';
import { usePageLoad } from '../hooks/usePageLoad';
import { useReveal } from '../hooks/useReveal';
import { actionsFromStats, allCompleteness, BAND_STROKE, BAND_TEXT, bandFor, formatPct } from '../utils/completeness';
import { cn, formatCompactCurrency } from '../utils/format';


function NoAccess() {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-slate-400" title="Ask an admin for access">
      <Lock className="size-3.5" /> No access · ask an admin
    </span>
  );
}

/**
 * Overall Data Completeness — visible to every signed-in user.
 * Shows every workstream's numbers; links into a workstream only for users who can open it.
 */
export function DashboardPage() {
  const { data, summaries, resetData } = useData();
  const user = useCurrentUser();
  const { isAdmin, canAccess } = useAccess();
  const toast = useToast();
  const loading = usePageLoad();
  if (loading) return <DashboardSkeleton />;

  // Rows only exist for workstreams the user can open; the rest come from server summaries.
  const overall = allCompleteness(data, summaries, canAccess);
  const board = overall.modules.map((s) => ({ module: s.module, actions: actionsFromStats(s) }));
  const openActions = board.reduce((t, b) => t + b.actions.length, 0);
  const blanks = board.reduce((t, b) => t + b.actions.reduce((s, a) => s + a.count, 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Gauge}
        title="Overall Data Completeness"
        description="Every workstream at a glance. Open the ones your role includes."
        actions={
          <>
            <span className="inline-flex h-9 items-center rounded-full border border-slate-200 bg-white px-3 text-xs text-slate-600">
              Viewing as {user.name} · {user.accessLevel}
            </span>
            {isAdmin && (
              <Button
                variant="secondary"
                onClick={() => {
                  if (window.confirm('Reload all workstreams from the spreadsheets in backend/mock-data? Edits and imports made in the app will be lost for everyone.')) {
                    resetData()
                      .then(() => toast('All workstreams reloaded from the spreadsheets.'))
                      .catch((err: unknown) => toast(err instanceof Error ? err.message : 'Couldn’t reset the data.', 'error'));
                  }
                }}
              >
                <RotateCcw /> Reset sample data
              </Button>
            )}
          </>
        }
      />

      {/* Headline numbers */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="col-span-2 flex animate-fade-up items-center gap-4 rounded-2xl bg-linear-to-br from-brand-700 to-brand-950 p-4 text-white shadow-lg shadow-brand-900/15 lg:col-span-1">
          <Ring pct={overall.pct} color="#fff" track="rgba(255,255,255,.18)" size={64} label={`${formatPct(overall.pct)} overall`} />
          <div>
            <p className="text-xs text-brand-200">Overall completeness</p>
            <p className="text-3xl font-bold tabular-nums"><AnimatedValue value={formatPct(overall.pct)} start /></p>
          </div>
        </div>
        <Kpi delay={80} label="Total vendors" value={String(summaries.vendor?.records ?? 0)} />
        <Kpi delay={160} label="Total contracts" value={String(summaries.contract?.records ?? 0)} />
        <Kpi delay={240} label="Systems / tools" value={String(summaries.it?.records ?? 0)} hint="IT applications" />
        <Kpi delay={320} label="Vendor annual spend" value={formatCompactCurrency(summaries.vendor?.sums.annualSpendAmount ?? 0)} />
      </div>

      {/* Completeness by workstream */}
      <section className="card p-5" aria-labelledby="by-workstream">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="by-workstream" className="font-semibold text-slate-900">Completeness by workstream</h2>
          <p className="text-xs text-slate-500">Red under 25% · amber 25–75% · green 75%+</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {overall.modules.map((s, i) => {
            const band = bandFor(s.pct);
            const mine = canAccess(s.module.key);
            return (
              <div key={s.module.key} style={{ animationDelay: `${i * 80}ms` }} className={cn('flex animate-fade-up flex-col gap-3 rounded-2xl border p-4', mine ? 'border-slate-200' : 'border-slate-200 bg-slate-50/60')}>
                <div className="flex items-center gap-3">
                  <Ring pct={s.pct} color={BAND_STROKE[band]} label={`${s.module.title} ${formatPct(s.pct)}`} />
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold text-slate-900"><s.module.icon className="size-4 text-brand-600" /> {s.module.title}</p>
                    <p className={cn('text-2xl font-bold tabular-nums', BAND_TEXT[band])}><AnimatedValue value={formatPct(s.pct)} start /></p>
                  </div>
                </div>
                <p className="text-xs text-slate-500">
                  {s.records} records · {s.missingIdRows} missing identifier{s.missingIdRows === 1 ? '' : 's'}
                </p>
                {mine ? (
                  <Link to={`/dashboard/${s.module.key}`} className="group inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                    Open {s.module.title} dashboard <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                  </Link>
                ) : (
                  <NoAccess />
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Risk register, disposition progress and sprint workload across workstreams */}
      <OverallInsights />

      {/* Action board */}
      <section aria-labelledby="actions">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="actions" className="font-semibold text-slate-900">Recommended actions</h2>
          <p className="text-xs text-slate-500">{openActions} open actions · {blanks} blank values to fill · biggest first</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {board.map(({ module: m, actions }) => {
            const s = overall.modules.find((x) => x.module.key === m.key)!;
            const mine = canAccess(m.key);
            return (
              <div key={m.key} className="flex flex-col gap-2.5 rounded-2xl bg-slate-100/80 p-3">
                <div className="flex items-center justify-between px-1 pt-1">
                  <span className="text-sm font-semibold text-slate-800">{m.title}</span>
                  <span className={cn('text-sm font-semibold tabular-nums', BAND_TEXT[bandFor(s.pct)])}>{formatPct(s.pct)}</span>
                </div>
                {actions.length === 0 && <p className="rounded-xl bg-white px-4 py-6 text-center text-sm text-slate-500">Nothing to fix here.</p>}
                {actions.map((a) => {
                  const share = s.records ? a.count / s.records : 0;
                  return (
                    <div key={a.field} className="flex flex-col rounded-xl border border-slate-200 bg-white p-3.5">
                      <span className={cn('self-start rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums', share >= 0.5 ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800')}>
                        {a.count} of {s.records} records
                      </span>
                      {/* Fixed two-line title so every card is the same height and rows line up across columns */}
                      <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 font-medium text-slate-800" title={a.label}>{a.label}</p>
                      <div className="mt-2.5">
                        {mine ? (
                          <Link to={`${m.path}?missing=${encodeURIComponent(a.field)}`} className="group inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                            Show records <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
                          </Link>
                        ) : (
                          <NoAccess />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Kpi({ label, value, hint, delay = 0 }: { label: string; value: string; hint?: string; delay?: number }) {
  const { ref, shown } = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} style={{ animationDelay: `${delay}ms` }} className={cn('card p-4', shown ? 'animate-fade-up' : 'opacity-0')}>
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums"><AnimatedValue value={value} start={shown} /></p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
