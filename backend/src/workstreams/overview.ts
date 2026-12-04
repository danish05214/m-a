import type { ModuleKey } from '../types.js';
import { getChanges, getRows } from './store.js';

/**
 * Integration-wide numbers for the Overall Completeness dashboard. Counts only (never the records
 * themselves), so every signed-in user may see them. The rules match the workstream dashboards
 * (frontend/src/components/dashboard/WorkstreamInsights.tsx).
 */

type Row = Record<string, string>;

const val = (r: Row, k: string) => (r[k] ?? '').trim().toLowerCase();
const is = (k: string, v: string) => (r: Row) => val(r, k) === v.toLowerCase();
const num = (v: string | undefined) => {
  const n = Number(String(v ?? '').replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export interface RiskFlag {
  id: string;
  label: string;
  module: ModuleKey;
  count: number;
}

export interface Overview {
  records: number;
  edited: number;
  risks: RiskFlag[];
  /** Records per disposition value, for the workstreams that have a disposition. */
  dispositions: { module: ModuleKey; total: number; counts: Record<string, number> }[];
  /** Records per sprint and workstream, in sprint order. */
  sprints: { sprint: string; counts: Partial<Record<ModuleKey, number>> }[];
}

const SPRINT_MODULES: ModuleKey[] = ['vendor', 'contract', 'it'];

export function overview(): Overview {
  const vendor = getRows('vendor');
  const contract = getRows('contract');
  const it = getRows('it');
  const fpa = getRows('fpa');
  const now = today();

  const phiContracts = contract.filter(is('sharingMemberPHIWithVendor', 'Yes'));
  const risks: RiskFlag[] = [
    { id: 'contract-phi-addendum', label: 'PHI shared, no regulatory addendum', module: 'contract' as const, count: phiContracts.filter(is('regulatoryAddendums', 'No')).length },
    { id: 'contract-phi-baa', label: 'PHI shared, no BAA', module: 'contract' as const, count: phiContracts.filter(is('baa', 'No')).length },
    {
      id: 'contract-past-expiry',
      label: 'Past expiration, still Active or Pending Renewal',
      module: 'contract' as const,
      count: contract.filter((r) => /^\d{4}-\d{2}-\d{2}/.test(r.expirationDate ?? '') && r.expirationDate!.slice(0, 10) < now && ['active', 'pending renewal'].includes(val(r, 'contractStatus'))).length,
    },
    { id: 'fpa-owner', label: 'Cost lines with no finance owner', module: 'fpa' as const, count: fpa.filter((r) => !val(r, 'owner')).length },
    { id: 'vendor-inactive-paid', label: 'Inactive vendors still paid', module: 'vendor' as const, count: vendor.filter((r) => is('active', 'No')(r) && num(r.annualSpendAmount) > 0).length },
    {
      id: 'it-phi-encryption',
      label: 'PHI apps with no encryption',
      module: 'it' as const,
      count: it.filter((r) => is('dataIncludePHI', 'Yes')(r) && ['', 'n/a', 'na', 'none'].includes(val(r, 'encryptionMethod'))).length,
    },
  ].sort((a, b) => b.count - a.count);

  const tally = (rows: Row[], key: string) => {
    const counts: Record<string, number> = {};
    for (const r of rows) {
      const v = (r[key] ?? '').trim() || 'Not set';
      counts[v] = (counts[v] ?? 0) + 1;
    }
    return counts;
  };

  const sprintMap = new Map<string, Partial<Record<ModuleKey, number>>>();
  for (const key of SPRINT_MODULES) {
    for (const r of getRows(key)) {
      const s = (r.sprint ?? '').trim();
      if (!s) continue;
      const c = sprintMap.get(s) ?? {};
      c[key] = (c[key] ?? 0) + 1;
      sprintMap.set(s, c);
    }
  }
  const sprintNo = (s: string) => Number(s.match(/\d+/)?.[0] ?? Number.MAX_SAFE_INTEGER);

  return {
    records: vendor.length + contract.length + it.length + fpa.length,
    edited: (['vendor', 'contract', 'it', 'fpa'] as ModuleKey[]).reduce((t, k) => t + Object.keys(getChanges(k)).length, 0),
    risks,
    dispositions: [
      { module: 'contract', total: contract.length, counts: tally(contract, 'disposition') },
      { module: 'it', total: it.length, counts: tally(it, 'applicationDisposition') },
    ],
    sprints: [...sprintMap.entries()].sort((a, b) => sprintNo(a[0]) - sprintNo(b[0]) || a[0].localeCompare(b[0])).map(([sprint, counts]) => ({ sprint, counts })),
  };
}
