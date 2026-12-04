import { ArrowRight, CircleAlert, Clock, Sparkles } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '../components/ui/Badge';
import { HomeSkeleton } from '../components/ui/Skeleton';
import { usePageLoad } from '../hooks/usePageLoad';
import { MODULES } from '../config/modules';
import { useCurrentUser } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { useAccess } from '../hooks/useAccess';
import type { ModuleKey, Row } from '../types';
import { initials, relativeTime } from '../utils/format';

const progressFor = (key: ModuleKey, rows: Row[]) => {
  const done = (k: string, v: string) => rows.filter((r) => r[k] === v).length;
  switch (key) {
    case 'vendor': return { label: 'Active', value: done('active', 'Yes') };
    case 'contract': return { label: 'Active contracts', value: done('contractStatus', 'Active') };
    case 'it': return { label: 'Disposition decided', value: rows.filter((r) => r.applicationDisposition && r.applicationDisposition !== 'TBD').length };
    case 'fpa': return { label: 'Within budget', value: rows.filter((r) => Number(r.actual) <= Number(r.budget)).length };
  }
};

export function HomePage() {
  const { data, logs } = useData();
  const user = useCurrentUser();
  const { modules, canAccess, canViewAuditLogs } = useAccess();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const loading = usePageLoad();
  if (loading) return <HomeSkeleton />;

  const attention = [
    ...data.contract.filter((c) => c.sharingMemberPHIWithVendor === 'Yes' && c.baa === 'No').map((c) => ({ module: 'contract' as const, id: c.projectID!, name: c.supplier!, reason: 'PHI shared · no signed BAA' })),
    ...data.contract.filter((c) => c.sharingMemberPHIWithVendor === 'Yes' && c.regulatoryAddendums === 'No').map((c) => ({ module: 'contract' as const, id: c.projectID!, name: c.supplier!, reason: 'PHI shared · no regulatory addendum' })),
    ...data.it.filter((a) => a.dataIncludePHI === 'Yes' && (!a.encryptionMethod || a.encryptionMethod === 'N/A')).map((a) => ({ module: 'it' as const, id: a.projectID!, name: a.appName!, reason: 'Holds PHI · no encryption documented' })),
    ...data.vendor.filter((v) => v.active === 'No' && Number(v.annualSpendAmount) > 0).map((v) => ({ module: 'vendor' as const, id: v.projectID!, name: v.vendorName!, reason: 'Inactive · still has annual spend' })),
  ].filter((a) => canAccess(a.module)).slice(0, 6);

  // Workstream users only see activity from their own workstream.
  const recent = (canViewAuditLogs ? logs : logs.filter((l) => modules.some((m) => m.title === l.module))).slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-linear-to-br from-brand-700 via-brand-800 to-brand-950 px-6 py-8 text-white shadow-xl shadow-brand-900/20 sm:px-10 sm:py-10">
        <div className="absolute -top-24 -right-16 size-72 rounded-full bg-brand-400/25 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 size-72 rounded-full bg-fuchsia-400/10 blur-3xl" />
        <div className="relative">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-brand-100 ring-1 ring-white/15">
            <Sparkles className="size-3.5" /> {greeting}, {user.name.split(' ')[0]}
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Welcome to SOT - ALIGN</h1>
          <p className="mt-2 max-w-2xl text-brand-100/90">
            One source of truth for vendor, contract, IT and financial alignment across the integration.
          </p>
          <dl className="mt-8 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {modules.map((m) => (
              <div key={m.key} className="rounded-2xl bg-white/8 px-4 py-3 ring-1 ring-white/10 backdrop-blur">
                <dt className="text-xs text-brand-200">{m.title} records</dt>
                <dd className="mt-0.5 text-2xl font-semibold tabular-nums">{data[m.key].length}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Module cards */}
      <section>
        <h2 className="mb-4 text-sm font-semibold tracking-wide text-slate-500 uppercase">Workstreams</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {modules.map((m) => {
            const rows = data[m.key];
            const p = progressFor(m.key, rows);
            const pct = rows.length ? Math.round((p.value / rows.length) * 100) : 0;
            return (
              <Link
                key={m.key}
                to={m.path}
                className="group card flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg hover:shadow-brand-900/5"
              >
                <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 transition group-hover:bg-brand-600 group-hover:text-white">
                  <m.icon className="size-5" />
                </span>
                <h3 className="mt-4 font-semibold text-slate-900">{m.title}</h3>
                <p className="mt-1 flex-1 text-sm text-slate-500">{m.description}</p>
                <div className="mt-5">
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-slate-500">{p.label}</span>
                    <span className="font-medium text-slate-700 tabular-nums">{p.value}/{rows.length} · {pct}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-linear-to-r from-brand-400 to-brand-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-brand-700">
                  Open {m.title} <ArrowRight className="size-4 transition group-hover:translate-x-1" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Activity + attention */}
      <section className="grid gap-4 lg:grid-cols-5">
        <div className="card lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900"><Clock className="size-4 text-slate-400" /> Recent activity</h2>
            {canViewAuditLogs && <Link to="/audit-logs" className="text-sm font-medium text-brand-700 hover:underline">View all</Link>}
          </div>
          <ul className="divide-y divide-slate-100">
            {recent.length === 0 && <li className="px-5 py-10 text-center text-sm text-slate-500">No recent activity in your workstream.</li>}
            {recent.map((l) => (
              <li key={l.id} className="flex gap-3 px-5 py-3.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{initials(l.user)}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-700">
                    <span className="font-medium text-slate-900">{l.user}</span> · {l.action.toLowerCase()} in <span className="font-medium">{l.module}</span>
                    {l.recordId !== '—' && <span className="ml-1 font-mono text-xs text-brand-700">{l.recordId}</span>}
                  </p>
                  <p className="truncate text-xs text-slate-500" title={l.details}>{l.details}</p>
                </div>
                <time className="shrink-0 text-xs whitespace-nowrap text-slate-400" dateTime={l.timestamp}>{relativeTime(l.timestamp)}</time>
              </li>
            ))}
          </ul>
        </div>

        <div className="card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900"><CircleAlert className="size-4 text-amber-500" /> Needs attention</h2>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">{attention.length}</span>
          </div>
          <ul className="divide-y divide-slate-100">
            {attention.length === 0 && <li className="px-5 py-10 text-center text-sm text-slate-500">All clear — nothing needs attention.</li>}
            {attention.map((a) => (
              <li key={a.id}>
                <Link to={MODULES[a.module].path} className="flex items-center gap-3 px-5 py-3.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{a.name}</p>
                    <p className="text-xs text-slate-500"><span className="font-mono text-brand-700">{a.id}</span> · {a.reason}</p>
                  </div>
                  <Badge value={MODULES[a.module].title} tone="gray" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
