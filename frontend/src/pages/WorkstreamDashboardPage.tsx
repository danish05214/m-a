import { ArrowRight, Table2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { WorkstreamInsights } from '../components/dashboard/WorkstreamInsights';
import { FieldCompleteness } from '../components/data/FieldCompleteness';
import { PageHeader } from '../components/ui/PageHeader';
import { DashboardSkeleton } from '../components/ui/Skeleton';
import { MODULES } from '../config/modules';
import { useData } from '../context/DataContext';
import { usePageLoad } from '../hooks/usePageLoad';
import type { ModuleKey } from '../types';

/**
 * Dashboard for one workstream: its KPI view (WorkstreamInsights) and data completeness. Routed only for users who can open
 * that workstream; clicking a field or fix opens the workstream's table filtered to the records missing it.
 */
export function WorkstreamDashboardPage({ module }: { module: ModuleKey }) {
  const config = MODULES[module];
  const { data } = useData();
  const navigate = useNavigate();
  const loading = usePageLoad();
  if (loading) return <DashboardSkeleton />;

  const rows = data[module];

  return (
    <>
      <PageHeader
        icon={config.icon}
        title={`${config.title} Dashboard`}
        description={`Key numbers and data completeness for the ${config.title} workstream`}
        actions={
          <Link
            to={config.path}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-xs transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <Table2 className="size-4" /> Open {config.title} table <ArrowRight className="size-4" />
          </Link>
        }
      />

      <WorkstreamInsights module={module} rows={rows} />

      <h2 className="mb-3 text-sm font-semibold tracking-wide text-slate-500 uppercase">Data completeness</h2>

      <FieldCompleteness
        config={config}
        rows={rows}
        onPickField={(field) => navigate(`${config.path}?missing=${encodeURIComponent(field)}`)}
      />
    </>
  );
}
