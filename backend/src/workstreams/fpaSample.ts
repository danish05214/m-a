import type { Row, Sheet } from './excel.js';

/**
 * Generated FP&A cost lines, used only when there is no FPA.xlsx in backend/excel/FPA (or backend/mock-data).
 * Deterministic: the same data every time. Some fields are left blank on purpose so the
 * completeness views have something to show.
 */
export function fpaSample(vendorIds: string[]): Sheet {
  let seed = 20261126;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)]!;
  const money = (n: number) => String(Math.round(n / 1000) * 1000);
  const owners = ['Aisha Khan', 'Brian Lee', 'Carla Gomez', 'David Chen', 'Emma Wilson', 'Farhan Ali', 'Grace Park', 'Hector Ruiz'];
  const blankRates: Record<string, number> = { vendorId: 0.04, costCenter: 0.1, glAccount: 0.92, forecast: 0.88, synergyTarget: 0.7, owner: 0.5, actual: 0.25 };

  const rows: Row[] = Array.from({ length: 32 }, (_, i) => {
    const budget = 40000 + rand() * 1360000;
    const row: Row = {
      costId: `FPA-${String(701 + i).padStart(4, '0')}`,
      vendorId: vendorIds.length ? vendorIds[(i * 5) % vendorIds.length]! : '',
      costCenter: `CC-${pick(['1100', '1200', '2100', '2400', '3300', '4500'])}`,
      category: pick(['Software', 'Software', 'Services', 'Medical', 'Hardware', 'Facilities']),
      fiscalYear: pick(['FY2025', 'FY2026', 'FY2026', 'FY2027']),
      budget: money(budget),
      actual: money(budget * (0.72 + rand() * 0.45)),
      synergyTarget: money(budget * (0.05 + rand() * 0.2)),
      owner: pick(owners),
      glAccount: `${pick(['6100', '6200', '6300', '7100', '7400'])}-${String(Math.floor(rand() * 100)).padStart(2, '0')}`,
      forecast: money(budget * (0.85 + rand() * 0.3)),
      notes: pick(['', '', 'Consolidation candidate post-close', 'Renegotiate at renewal', 'Pending TSA exit']),
    };
    for (const [k, rate] of Object.entries(blankRates)) if (rand() < rate) row[k] = '';
    return row;
  });

  const labels: [string, string][] = [
    ['costId', 'Cost Line ID'], ['vendorId', 'Acquired Company Vendor ID'], ['costCenter', 'Cost Center'], ['category', 'Category'],
    ['fiscalYear', 'Fiscal Year'], ['budget', 'Annual Budget'], ['actual', 'Actual Spend'], ['synergyTarget', 'Synergy Target'],
    ['owner', 'Finance Owner'], ['glAccount', 'GL Account'], ['forecast', 'Q4 Forecast'], ['notes', 'Notes'],
  ];
  return { columns: labels.map(([key, label]) => ({ key, label })), rows };
}
