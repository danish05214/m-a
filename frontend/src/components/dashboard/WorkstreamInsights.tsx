import type { ModuleKey, Row, Stat } from '../../types';
import { formatCompactCurrency as money } from '../../utils/format';
import { addDays, blank, groupBy, is, isDate, num, pctOf, sumOf, today, where } from '../../utils/insights';
import { StatCard } from '../ui/StatCard';
import { BarList, CheckList, PairColumns, Panel, ProgressList, SplitBar, Tiles } from './Widgets';

/**
 * The KPI view at the top of each workstream dashboard. Every number is calculated live from the
 * workstream's records, so edits and imports show up immediately. Column keys match the spreadsheets.
 */
export function WorkstreamInsights({ module, rows }: { module: ModuleKey; rows: Row[] }) {
  const View = VIEWS[module];
  return <View rows={rows} />;
}

const VIEWS: Record<ModuleKey, (p: { rows: Row[] }) => React.JSX.Element> = {
  vendor: VendorView,
  contract: ContractView,
  it: ItView,
  fpa: FpaView,
};

function KpiRow({ stats }: { stats: Stat[] }) {
  return <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map((s, i) => <StatCard key={s.label} stat={s} animate delay={i * 80} />)}</div>;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ── Vendor: spend and portfolio ─────────────────────────────────────── */
function VendorView({ rows }: { rows: Row[] }) {
  const spend = sumOf(rows, 'annualSpendAmount');
  const active = where(rows, is('active', 'Yes')).length;
  const inactivePaid = where(rows, (r) => is('active', 'No')(r) && num(r.annualSpendAmount) > 0);
  const overlap = where(rows, is('currentCareSourceVendor', 'Yes'));
  const top = [...rows].sort((a, b) => num(b.annualSpendAmount) - num(a.annualSpendAmount)).slice(0, 5);

  return (
    <>
      <KpiRow stats={[
        { label: 'Annual spend', value: money(spend), hint: `${money(sumOf(rows, 'vendorMonthlySpendAmount'))} per month`, tone: 'brand' },
        { label: 'Active vendors', value: `${active} of ${rows.length}`, hint: `${pctOf(active, rows.length)}% active`, tone: 'green' },
        { label: 'Inactive, still paid', value: String(inactivePaid.length), hint: `${money(sumOf(inactivePaid, 'annualSpendAmount'))} annual spend`, tone: inactivePaid.length ? 'red' : 'green' },
        { label: 'Already CareSource vendors', value: String(overlap.length), hint: `${money(sumOf(overlap, 'annualSpendAmount'))} overlapping spend`, tone: 'blue' },
      ]} />
      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Panel title="Spend by vendor type" aside="Top 6 by annual spend">
          <BarList format={money} items={groupBy(rows, 'vendorType', 'annualSpendAmount').slice(0, 6).map((g) => ({ label: g.label, value: g.value, note: plural(g.count, 'vendor') }))} />
        </Panel>
        <Panel title="Admin vs medical spend">
          <SplitBar format={money} parts={groupBy(rows, 'medicalExpense', 'annualSpendAmount').map((g) => ({ label: g.label, value: g.value }))} />
          <h3 className="mt-6 mb-2 text-sm font-semibold text-slate-800">Top 5 vendors by spend</h3>
          <ol className="divide-y divide-slate-100 text-sm">
            {top.map((r, i) => (
              <li key={r.projectID ?? i} className="flex justify-between gap-3 py-2">
                <span className="truncate text-slate-600">{i + 1}. {r.vendorName || r.projectID}</span>
                <span className="shrink-0 font-medium text-slate-800 tabular-nums">{money(num(r.annualSpendAmount))}</span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </>
  );
}

/* ── Contract: lifecycle and risk ────────────────────────────────────── */
const STATUS_ORDER = ['Active', 'In Negotiation', 'Pending Renewal', 'Expired', 'Terminated'];

function ContractView({ rows }: { rows: Row[] }) {
  const now = today();
  const phi = where(rows, is('sharingMemberPHIWithVendor', 'Yes'));
  const phiNoAddendum = where(phi, is('regulatoryAddendums', 'No')).length;
  const statuses = groupBy(rows, 'contractStatus', 'annualAmountSpend')
    .sort((a, b) => (STATUS_ORDER.indexOf(a.label) + 1 || 99) - (STATUS_ORDER.indexOf(b.label) + 1 || 99));
  const exp = (r: Row) => (isDate(r.expirationDate) ? r.expirationDate!.slice(0, 10) : '');
  const inWindow = (from: number, to: number) => where(rows, (r) => !!exp(r) && exp(r) > addDays(now, from) && exp(r) <= addDays(now, to)).length;
  const pastButOpen = where(rows, (r) => !!exp(r) && exp(r) < now && ['active', 'pending renewal'].includes((r.contractStatus ?? '').toLowerCase())).length;

  return (
    <>
      <KpiRow stats={[
        { label: 'Contracts', value: String(rows.length), hint: `${where(rows, is('hierarchicalType', 'Parent')).length} parent · ${where(rows, is('hierarchicalType', 'Child')).length} child`, tone: 'brand' },
        { label: 'Annual spend', value: money(sumOf(rows, 'annualAmountSpend')), hint: `${where(rows, is('contractSpendOver500KAnnually', 'Yes')).length} over $500K a year`, tone: 'blue' },
        { label: 'Share member PHI', value: String(phi.length), hint: `${phiNoAddendum} without a regulatory addendum`, tone: phiNoAddendum ? 'amber' : 'green' },
        { label: 'Termination costs', value: money(sumOf(rows, 'terminationCosts')), hint: 'If every contract were exited', tone: 'red' },
      ]} />
      <Panel title="Contract status" aside="Count and annual spend" className="mb-6">
        <Tiles items={statuses.map((s) => ({ label: s.label, value: String(s.count), note: money(s.value) }))} />
      </Panel>
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Expiration date vs today">
          <BarList
            items={[
              { label: 'Already past', value: where(rows, (r) => !!exp(r) && exp(r) < now).length, color: 'bg-red-400' },
              { label: 'Next 90 days', value: inWindow(-1, 90), color: 'bg-amber-400' },
              { label: 'In 3–6 months', value: inWindow(90, 180), color: 'bg-brand-500' },
              { label: 'In 6–12 months', value: inWindow(180, 365), color: 'bg-brand-400' },
              { label: 'Over a year away', value: where(rows, (r) => !!exp(r) && exp(r) > addDays(now, 365)).length, color: 'bg-brand-300' },
              { label: 'No date', value: where(rows, (r) => !exp(r)).length, color: 'bg-slate-300' },
            ]}
          />
          <h3 className="mt-6 mb-3 text-sm font-semibold text-slate-800">Disposition</h3>
          <SplitBar parts={groupBy(rows, 'disposition').map((g) => ({ label: g.label, value: g.count }))} />
        </Panel>
        <Panel title="Compliance checks" aside="0 means no issues">
          <CheckList items={[
            { label: 'PHI shared without a BAA', count: where(phi, is('baa', 'No')).length },
            { label: 'PHI shared without a regulatory addendum', count: phiNoAddendum },
            { label: 'No SLA in the contract', count: where(rows, is('slaInContract', 'No')).length },
            { label: 'Not loaded in Ariba', count: where(rows, is('inAriba', 'No')).length },
            { label: 'Past expiration but still Active or Pending Renewal', count: pastButOpen, hint: 'Check the dates or the status' },
          ]} />
        </Panel>
      </div>
    </>
  );
}

/* ── IT: data and decommission ───────────────────────────────────────── */
const NO_ENCRYPTION = ['', 'n/a', 'na', 'none'];

function ItView({ rows }: { rows: Row[] }) {
  const phi = where(rows, is('dataIncludePHI', 'Yes'));
  const phiNoEnc = where(phi, (r) => NO_ENCRYPTION.includes((r.encryptionMethod ?? '').trim().toLowerCase())).length;
  const ai = where(rows, is('isThereAnyAIOrMachineLearning', 'Yes'));
  const apps = new Set(rows.map((r) => (r.appName ?? '').trim()).filter(Boolean)).size;
  const years = [...new Set(rows.flatMap((r) => [r.dateToBeMigrated, r.decomEndDate]).filter(isDate).map((d) => d!.slice(0, 4)))].sort();
  const yes = (key: string) => where(rows, is(key, 'Yes')).length;

  return (
    <>
      <KpiRow stats={[
        { label: 'Applications', value: String(rows.length), hint: `${apps} distinct apps`, tone: 'brand' },
        { label: 'Spend per year', value: money(sumOf(rows, 'totalSpendByYear')), hint: `${money(sumOf(rows, 'contractCost'))} contract cost`, tone: 'blue' },
        { label: 'PHI, no encryption', value: String(phiNoEnc), hint: `of ${plural(phi.length, 'PHI app')}`, tone: phiNoEnc ? 'red' : 'green' },
        { label: 'Use AI / ML', value: String(ai.length), hint: `${where(ai, is('dataIncludePHI', 'Yes')).length} also hold PHI`, tone: 'amber' },
      ]} />
      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel title="Application disposition" aside="Shaded by spend per year">
          <Tiles heat cols="sm:grid-cols-3" items={groupBy(rows, 'applicationDisposition', 'totalSpendByYear').map((g) => ({ label: g.label, value: String(g.count), note: money(g.value), weight: g.value }))} />
        </Panel>
        <Panel title="Deployment model">
          <BarList items={groupBy(rows, 'deploymentModel').map((g) => ({ label: g.label, value: g.count }))} />
          <h3 className="mt-6 mb-2 text-sm font-semibold text-slate-800">Data flows</h3>
          <Tiles cols="grid-cols-3" items={[
            { label: 'Outbound', value: String(yes('outboundDataNeeds')) },
            { label: 'Inbound', value: String(yes('inboundDataNeeds')) },
            { label: 'Historical', value: String(yes('historicalDataNeeds')) },
          ]} />
        </Panel>
      </div>
      <Panel title="Migration and decommission timeline" aside="Applications per year" className="mb-6">
        <PairColumns
          series={[`To migrate (${rows.filter((r) => isDate(r.dateToBeMigrated)).length})`, `Decommission ends (${rows.filter((r) => isDate(r.decomEndDate)).length})`]}
          groups={years.map((y) => ({
            label: y,
            a: rows.filter((r) => r.dateToBeMigrated?.startsWith(y)).length,
            b: rows.filter((r) => r.decomEndDate?.startsWith(y)).length,
          }))}
        />
      </Panel>
    </>
  );
}

/* ── FP&A: budget tracker ────────────────────────────────────────────── */
function FpaView({ rows }: { rows: Row[] }) {
  const reported = where(rows, (r) => !blank(r.actual));
  const synergy = where(rows, (r) => num(r.synergyTarget) > 0);
  const noOwner = where(rows, (r) => blank(r.owner)).length;
  const missing = (key: string) => where(rows, (r) => blank(r[key])).length;

  return (
    <>
      <KpiRow stats={[
        { label: 'Annual budget', value: money(sumOf(rows, 'budget')), hint: plural(rows.length, 'cost line'), tone: 'brand' },
        { label: 'Actual spend reported', value: money(sumOf(reported, 'actual')), hint: `${reported.length} of ${rows.length} lines reported`, tone: 'blue' },
        { label: 'Synergy target', value: money(sumOf(synergy, 'synergyTarget')), hint: `Set on ${plural(synergy.length, 'line')}`, tone: 'green' },
        { label: 'No finance owner', value: String(noOwner), hint: `of ${plural(rows.length, 'cost line')}`, tone: noOwner ? 'amber' : 'green' },
      ]} />
      <div className="mb-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel title="Budget vs actual by category" aside="Actual (dark) against budget (light)">
          <ProgressList format={money} items={groupBy(rows, 'category', 'budget').map((g) => ({ label: g.label, total: g.value, part: sumOf(where(rows, (r) => ((r.category ?? '').trim() || 'Not set') === g.label), 'actual') }))} />
        </Panel>
        <Panel title="By fiscal year">
          <ul className="divide-y divide-slate-100 text-sm">
            {groupBy(rows, 'fiscalYear', 'budget').sort((a, b) => a.label.localeCompare(b.label)).map((g) => {
              const actual = sumOf(where(rows, (r) => ((r.fiscalYear ?? '').trim() || 'Not set') === g.label), 'actual');
              return (
                <li key={g.label} className="flex justify-between gap-3 py-2">
                  <span className="text-slate-600">{g.label}</span>
                  <span className="text-slate-500 tabular-nums"><span className="font-medium text-slate-800">{money(actual)}</span> of {money(g.value)}</span>
                </li>
              );
            })}
          </ul>
          <h3 className="mt-6 mb-3 text-sm font-semibold text-slate-800">Missing finance data</h3>
          <BarList
            color="bg-amber-400"
            format={(n) => `${n} / ${rows.length}`}
            items={[
              { label: 'GL account', value: missing('glAccount') },
              { label: 'Q4 forecast', value: missing('forecast') },
              { label: 'Synergy target', value: missing('synergyTarget') },
              { label: 'Finance owner', value: noOwner },
              { label: 'Actual spend', value: missing('actual') },
            ].sort((a, b) => b.value - a.value)}
            empty="No missing finance data"
          />
        </Panel>
      </div>
    </>
  );
}
