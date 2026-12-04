import type { AuditAction, AuditLog, ModuleKey, Row } from '../types';

/* Deterministic pseudo-random generator → sample data is identical on every load. */
let seed = 20261116;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
const weighted = <T,>(pairs: [T, number][]): T => {
  const total = pairs.reduce((t, [, w]) => t + w, 0);
  let r = rand() * total;
  for (const [v, w] of pairs) if ((r -= w) <= 0) return v;
  return pairs[0]![0];
};
const pad = (n: number, len = 4) => String(n).padStart(len, '0');
const money = (min: number, max: number) => String(Math.round((min + rand() * (max - min)) / 1000) * 1000);
const date = (year: number) => `${year}-${pad(1 + Math.floor(rand() * 12), 2)}-${pad(1 + Math.floor(rand() * 28), 2)}`;

export const OWNERS = [
  'Aisha Khan', 'Brian Lee', 'Carla Gomez', 'David Chen', 'Emma Wilson',
  'Farhan Ali', 'Grace Park', 'Hector Ruiz', 'Isla Murphy', 'James Okoro',
];

/* ---------------- Vendors ---------------- */
const SURNAMES = ['Patel', 'Nguyen', 'Okafor', 'Schmidt', 'Rossi', 'Kim', 'Haddad', 'Larsen', 'Moreno', 'Fischer', 'Bennett', 'Walsh', 'Ortiz', 'Sato', 'Novak', 'Reyes', 'Price', 'Carter', 'Lopez', 'Ward'];
const FIXED_VENDORS: [string, string, string, string][] = [
  ['Rodriguez, Figueroa and Sanchez', 'Payee', 'Hardware Supplier for data center equipment', 'Yes'],
  ['Doyle Ltd', 'Contract', 'Software License provider', 'Yes'],
  ['Mcclain, Miller and Henderson', 'Provider', 'Hardware Supplier for end-user devices', 'Yes'],
  ['Davis and Sons', 'Payee', 'Medical Services provider', 'Yes'],
  ['Guzman, Hoffman and Baldwin', 'Payee', 'Medical Services provider - outpatient', 'No'],
];
const NAME_PATTERNS = [
  (a: string) => `${a} Ltd`,
  (a: string) => `${a} and Sons`,
  (a: string, b: string, c: string) => `${a}, ${b} and ${c}`,
  (a: string) => `${a} Health Group`,
  (a: string) => `${a} Technologies`,
  (a: string, b: string) => `${a} & ${b} LLC`,
  (a: string) => `${a} Medical Supply`,
  (a: string) => `${a} Consulting`,
];
const SERVICES: Record<string, string[]> = {
  Payee: ['Hardware Supplier', 'Office supplies and print services', 'Facilities maintenance', 'Medical Services provider', 'Courier and logistics'],
  Contract: ['Software License provider', 'Cloud hosting and infrastructure', 'Consulting and advisory services', 'Data analytics platform', 'Managed security services'],
  Provider: ['Medical Services provider', 'Behavioral health services', 'Lab diagnostics', 'Pharmacy benefit services', 'Home health services'],
};

const vendorNames = new Set(FIXED_VENDORS.map((v) => v[0]));
while (vendorNames.size < 48) {
  vendorNames.add(pick(NAME_PATTERNS)(pick(SURNAMES), pick(SURNAMES), pick(SURNAMES)));
}

const vendors: Row[] = [...vendorNames].map((name, i) => {
  const fixed = FIXED_VENDORS[i];
  const type = fixed?.[1] ?? weighted([['Payee', 4], ['Contract', 3], ['Provider', 3]]);
  return {
    vendorId: `ACQ-VID-${2001 + i}`,
    sapId: `SAP-${500001 + i}`,
    vendorName: name,
    vendorType: type,
    description: fixed?.[2] ?? pick(SERVICES[type]!),
    active: fixed?.[3] ?? weighted([['Yes', 5], ['No', 1]]),
    owner: pick(OWNERS),
    priority: weighted([['High', 2], ['Medium', 3], ['Low', 2]]),
    approvalStatus: weighted([['Approved', 4], ['Pending', 3], ['In Review', 2], ['Rejected', 1]]),
    annualSpend: money(15000, 1800000),
    region: pick(['Midwest', 'Northeast', 'South', 'West']),
    paymentTerms: weighted([['Net 30', 4], ['Net 45', 2], ['Net 60', 2], ['Net 90', 1]]),
    contactEmail: `ap@${name.toLowerCase().replace(/[^a-z]+/g, '').slice(0, 18)}.example.com`,
    lastReviewed: date(2025 + Math.floor(rand() * 2)),
  };
});

/* ---------------- Contracts ---------------- */
const CONTRACT_SUFFIX = ['Master Services Agreement', 'Services SOW', 'Enterprise License', 'Support Renewal', 'Data Processing Addendum', 'Equipment Lease'];
const contracts: Row[] = Array.from({ length: 40 }, (_, i) => {
  const v = vendors[(i * 7) % vendors.length]!;
  const start = 2023 + Math.floor(rand() * 3);
  const short = v.vendorName.split(/[ ,&]/)[0];
  return {
    contractId: `CON-${pad(1001 + i)}`,
    vendorId: v.vendorId,
    contractName: `${short} ${pick(CONTRACT_SUFFIX)}`,
    contractType: weighted([['MSA', 3], ['SOW', 3], ['License', 2], ['Service Agreement', 2], ['NDA', 1]]),
    startDate: date(start),
    endDate: date(start + 2 + Math.floor(rand() * 2)),
    annualValue: money(20000, 1500000),
    autoRenew: weighted([['Yes', 1], ['No', 1]]),
    owner: pick(OWNERS),
    priority: weighted([['High', 2], ['Medium', 3], ['Low', 2]]),
    approvalStatus: weighted([['Approved', 4], ['Pending', 3], ['In Review', 2], ['Rejected', 1]]),
    renewalNoticeDays: pick(['30', '60', '90', '120']),
    terminationForConvenience: weighted([['Yes', 2], ['No', 1]]),
    legalReviewer: pick(['Nina Brooks', 'Omar Haddad', 'Priya Raman', 'Tom Ellis']),
  };
});

/* ---------------- IT applications ---------------- */
const APP_NAMES = [
  'Claims Processing Portal', 'Member Enrollment', 'Provider Directory', 'Pharmacy Benefits Engine', 'HR Payroll',
  'General Ledger', 'Care Management Suite', 'Enterprise Data Warehouse', 'Document Imaging', 'Contact Center CRM',
  'Utilization Review', 'Billing & Invoicing', 'Identity & Access Mgmt', 'Reporting Hub', 'Network Monitoring',
  'Prior Authorization', 'Provider Credentialing', 'Member Mobile App', 'Fraud Analytics', 'Procurement Portal',
  'Email & Collaboration', 'Endpoint Management', 'Case Management', 'Quality Measures (HEDIS)', 'Benefits Configuration',
  'Encounter Submissions', 'Vendor Risk Platform', 'Learning Management', 'Facilities Booking', 'Expense Management',
];
const apps: Row[] = APP_NAMES.map((name, i) => {
  const disposition = weighted([['Migrate', 4], ['Retain', 3], ['Replace', 2], ['Retire', 2]]);
  return {
    appId: `APP-${pad(301 + i)}`,
    appName: name,
    vendorId: vendors[(i * 3) % vendors.length]!.vendorId,
    criticality: weighted([['High', 3], ['Medium', 4], ['Low', 2]]),
    disposition,
    migrationWave: disposition === 'Retain' ? 'N/A' : pick(['Wave 1', 'Wave 2', 'Wave 3']),
    targetDate: date(2026 + Math.floor(rand() * 2)),
    readiness: weighted([['In Progress', 4], ['Ready', 3], ['Not Started', 2], ['Blocked', 1]]),
    users: String(Math.round(25 + rand() * 4800)),
    owner: pick(OWNERS),
    hosting: weighted([['SaaS', 4], ['Public Cloud', 3], ['On-prem', 2], ['Private Cloud', 1]]),
    dataClassification: weighted([['Confidential', 3], ['PHI', 3], ['Internal', 3], ['Public', 1]]),
    annualCost: money(10000, 900000),
  };
});

/* ---------------- FP&A ---------------- */
const costs: Row[] = Array.from({ length: 32 }, (_, i) => {
  const budget = Number(money(40000, 1400000));
  return {
    costId: `FPA-${pad(701 + i)}`,
    vendorId: vendors[(i * 5) % vendors.length]!.vendorId,
    costCenter: `CC-${pick(['1100', '1200', '2100', '2400', '3300', '4500'])}`,
    category: weighted([['Software', 4], ['Services', 3], ['Medical', 3], ['Hardware', 2], ['Facilities', 1]]),
    fiscalYear: weighted([['FY2026', 3], ['FY2025', 2], ['FY2027', 2]]),
    budget: String(budget),
    actual: String(Math.round((budget * (0.72 + rand() * 0.45)) / 1000) * 1000),
    synergyTarget: String(Math.round((budget * (0.05 + rand() * 0.2)) / 1000) * 1000),
    owner: pick(OWNERS),
    glAccount: `${pick(['6100', '6200', '6300', '7100', '7400'])}-${pad(Math.floor(rand() * 100), 2)}`,
    forecast: String(Math.round((budget * (0.85 + rand() * 0.3)) / 1000) * 1000),
    notes: pick(['', '', 'Consolidation candidate post-close', 'Renegotiate at renewal', 'Pending TSA exit', 'Duplicate spend with acquirer vendor']),
  };
});

/*
 * Realistic gaps: real integration data is never fully populated, so some fields are left blank
 * (deterministically) to make the completeness dashboards meaningful. Rates = share of records blank.
 */
const BLANK_RATES: Record<ModuleKey, Record<string, number>> = {
  vendor: { sapId: 0.06, vendorType: 0.1, description: 0.12, owner: 0.62, region: 0.35, paymentTerms: 0.45, contactEmail: 0.7, lastReviewed: 0.85, annualSpend: 0.12, priority: 0.04 },
  contract: { vendorId: 0.15, endDate: 0.7, renewalNoticeDays: 0.8, terminationForConvenience: 0.75, legalReviewer: 0.55, owner: 0.3, annualValue: 0.1, autoRenew: 0.45 },
  it: { vendorId: 0.2, targetDate: 0.55, owner: 0.45, hosting: 0.6, dataClassification: 0.65, annualCost: 0.7, users: 0.35 },
  fpa: { vendorId: 0.04, costCenter: 0.1, glAccount: 0.92, forecast: 0.88, synergyTarget: 0.7, owner: 0.5, actual: 0.25, category: 0.05 },
};
const withGaps = (key: ModuleKey, rows: Row[]) =>
  rows.map((r) => {
    const out = { ...r };
    for (const [field, rate] of Object.entries(BLANK_RATES[key])) if (rand() < rate) out[field] = '';
    return out;
  });

export const INITIAL_DATA: Record<ModuleKey, Row[]> = {
  vendor: withGaps('vendor', vendors),
  contract: withGaps('contract', contracts),
  it: withGaps('it', apps),
  fpa: withGaps('fpa', costs),
};

/* ---------------- Seeded audit history ---------------- */
const MODULE_META: { title: string; rows: Row[]; id: string; fields: [string, string, string[]][] }[] = [
  { title: 'Vendor', rows: vendors, id: 'vendorId', fields: [['approvalStatus', 'Approval Status', ['Pending', 'In Review', 'Approved']], ['priority', 'Priority', ['Low', 'Medium', 'High']], ['owner', 'Vendor Owner', OWNERS]] },
  { title: 'Contract', rows: contracts, id: 'contractId', fields: [['approvalStatus', 'Approval Status', ['Pending', 'In Review', 'Approved']], ['autoRenew', 'Auto Renew', ['No', 'Yes']]] },
  { title: 'IT', rows: apps, id: 'appId', fields: [['readiness', 'Readiness', ['Not Started', 'In Progress', 'Ready']], ['migrationWave', 'Migration Wave', ['Wave 1', 'Wave 2', 'Wave 3']], ['disposition', 'Disposition', ['Retain', 'Migrate', 'Replace']]] },
  { title: 'FP&A', rows: costs, id: 'costId', fields: [['owner', 'Finance Owner', OWNERS], ['fiscalYear', 'Fiscal Year', ['FY2025', 'FY2026', 'FY2027']]] },
];

export function buildSeedLogs(now = Date.now()): AuditLog[] {
  seed = 777; // independent, repeatable sequence
  const logs: AuditLog[] = [];
  let t = now - 1000 * 60 * 25;
  for (let i = 0; i < 42; i++) {
    const meta = pick(MODULE_META);
    const action: AuditAction = weighted([['Edit', 7], ['Bulk Edit', 2], ['Import', 1]]);
    let recordId = '—';
    let details: string;
    if (action === 'Import') {
      const n = 3 + Math.floor(rand() * 20);
      const added = Math.floor(rand() * n);
      details = `Imported ${n} row(s) from ${meta.title.toLowerCase().replace('&', '')}-update.csv: ${added} added, ${n - added} updated`;
    } else {
      const [, label, values] = pick(meta.fields);
      const from = pick(values);
      const to = pick(values.filter((v) => v !== from));
      const row = pick(meta.rows);
      recordId = row[meta.id]!;
      details = action === 'Bulk Edit' ? `${label}: "${from}" → "${to}" (applied to ${2 + Math.floor(rand() * 6)} records)` : `${label}: "${from}" → "${to}"`;
    }
    logs.push({ id: `seed-${i}`, timestamp: new Date(t).toISOString(), user: pick(OWNERS), module: meta.title, action, recordId, details });
    t -= 1000 * 60 * (20 + Math.floor(rand() * 900));
  }
  return logs;
}
