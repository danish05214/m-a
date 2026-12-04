import type { Row } from '../types';

/** Small helpers for the workstream dashboards. All figures are calculated live from the records. */

export const num = (v: string | undefined) => {
  const n = Number(String(v ?? '').replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
export const sumOf = (rows: Row[], key: string) => rows.reduce((t, r) => t + num(r[key]), 0);
export const where = (rows: Row[], test: (r: Row) => boolean) => rows.filter(test);
export const is = (key: string, value: string) => (r: Row) => (r[key] ?? '').trim().toLowerCase() === value.toLowerCase();
export const blank = (v: string | undefined) => !v || !String(v).trim();
export const pctOf = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

export interface Group {
  label: string;
  count: number;
  /** Sum of `valueKey`, when one was given. */
  value: number;
}

/** Records grouped by a column, largest first (by value when given, else by count). Blanks are "Not set". */
export function groupBy(rows: Row[], key: string, valueKey?: string): Group[] {
  const map = new Map<string, Group>();
  for (const r of rows) {
    const label = (r[key] ?? '').trim() || 'Not set';
    const g = map.get(label) ?? { label, count: 0, value: 0 };
    g.count += 1;
    if (valueKey) g.value += num(r[valueKey]);
    map.set(label, g);
  }
  return [...map.values()].sort((a, b) => (valueKey ? b.value - a.value : b.count - a.count) || a.label.localeCompare(b.label));
}

/** Today as YYYY-MM-DD (local time), for comparing with date columns. */
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const addDays = (iso: string, days: number) => new Date(new Date(`${iso}T00:00:00`).getTime() + days * 86400000).toISOString().slice(0, 10);
export const isDate = (v: string | undefined) => /^\d{4}-\d{2}-\d{2}/.test(v ?? '');
