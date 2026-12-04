import { Download, History } from 'lucide-react';
import { useMemo } from 'react';
import { DataTable } from '../components/data/DataTable';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { ModulePageSkeleton } from '../components/ui/Skeleton';
import { StatCard } from '../components/ui/StatCard';
import { usePageLoad } from '../hooks/usePageLoad';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { AUDIT_COLUMNS } from '../config/modules';
import { useVisibleColumns } from '../context/SettingsContext';
import type { Row } from '../types';
import { downloadText, toCSV } from '../utils/csv';
import { formatTimestamp, initials, relativeTime } from '../utils/format';

export function AuditLogsPage() {
  const { logs } = useData();
  const columns = useVisibleColumns('audit', AUDIT_COLUMNS);
  const toast = useToast();
  // ISO timestamps sort correctly as strings, so the "When" column sorts chronologically.
  const rows: Row[] = useMemo(() => logs.map((l) => ({ ...l })), [logs]);
  const dayAgo = Date.now() - 86400000;
  const loading = usePageLoad();
  if (loading) return <ModulePageSkeleton />;

  const exportCsv = () => {
    downloadText(
      `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV([['Timestamp (UTC)', 'User', 'Module', 'Action', 'Record ID', 'Details'], ...logs.map((l) => [l.timestamp, l.user, l.module, l.action, l.recordId, l.details])]),
    );
    toast(`Exported ${logs.length} log entries.`);
  };

  return (
    <>
      <PageHeader
        icon={History}
        title="Audit Logs"
        description="Field-level history of every edit and import"
        actions={<Button variant="secondary" onClick={exportCsv} disabled={!logs.length}><Download /> Export CSV</Button>}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard stat={{ label: 'Total events', value: String(logs.length), tone: 'brand' }} />
        <StatCard stat={{ label: 'Last 24 hours', value: String(logs.filter((l) => new Date(l.timestamp).getTime() > dayAgo).length), tone: 'blue' }} />
        <StatCard stat={{ label: 'Imports', value: String(logs.filter((l) => l.action === 'Import').length), tone: 'green' }} />
        <StatCard stat={{ label: 'Contributors', value: String(new Set(logs.map((l) => l.user)).size), tone: 'amber' }} />
      </div>
      <DataTable
        columns={columns}
        rows={rows}
        idKey="id"
        defaultPageSize={10}
        emptyMessage="Edits and imports on Vendor, Contract, IT and FP&A will appear here."
        renderCell={(col, row) => {
          switch (col.key) {
            case 'timestamp':
              return (
                <span title={formatTimestamp(row.timestamp!)} className="font-sans text-sm font-normal text-slate-700">
                  {relativeTime(row.timestamp!)}
                  <span className="block text-xs text-slate-400">{formatTimestamp(row.timestamp!)}</span>
                </span>
              );
            case 'user':
              return (
                <span className="flex items-center gap-2">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-[11px] font-semibold text-brand-700">{initials(row.user!)}</span>
                  {row.user}
                </span>
              );
            case 'action':
              return <Badge value={row.action!} />;
            case 'recordId':
              return <span className="font-mono text-xs text-brand-700">{row.recordId}</span>;
            case 'details':
              return <span className="text-slate-600">{row.details}</span>;
            default:
              return undefined;
          }
        }}
      />
    </>
  );
}
