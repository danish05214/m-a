import type { ColumnDef } from '../types';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usdCompact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });

export const formatCurrency = (n: number) => usd.format(n);
export const formatCompactCurrency = (n: number) => usdCompact.format(n);

/** A checkbox column's value is ticked when it is "Yes" (also accepts true / Y / 1 / X from imports). */
export const isChecked = (value: string | undefined) => /^(yes|y|true|1|x)$/i.test((value ?? '').trim());

export function formatCell(col: ColumnDef, value: string | undefined): string {
  if (col.type === 'checkbox') return isChecked(value) ? 'Yes' : 'No';
  if (value === undefined || value === '') return '';
  if (col.currency && !Number.isNaN(Number(value))) return usd.format(Number(value));
  if (col.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  if (col.type === 'number' && !Number.isNaN(Number(value))) return Number(value).toLocaleString('en-US');
  return value;
}

export const formatTimestamp = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export function relativeTime(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'just now';
  const units: [number, string][] = [[60, 'minute'], [3600, 'hour'], [86400, 'day'], [604800, 'week'], [2592000, 'month']];
  let label = '';
  for (let i = units.length - 1; i >= 0; i--) {
    const [secs, name] = units[i];
    if (diff >= secs) {
      const n = Math.floor(diff / secs);
      label = `${n} ${name}${n > 1 ? 's' : ''} ago`;
      break;
    }
  }
  return label;
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');

export type Tone = 'green' | 'amber' | 'red' | 'blue' | 'violet' | 'gray';

const TONES: Record<string, Tone> = {
  approved: 'green', ready: 'green', yes: 'green', retain: 'green', low: 'green', active: 'green', import: 'green',
  pending: 'amber', 'in progress': 'amber', medium: 'amber', migrate: 'amber', edit: 'violet',
  rejected: 'red', blocked: 'red', no: 'red', high: 'red', retire: 'red', critical: 'red',
  create: 'green', enable: 'green', update: 'violet', disable: 'red', disabled: 'red', 'password reset': 'amber',
  administrator: 'violet', editor: 'blue', viewer: 'gray',
  'in review': 'blue',
  // Disposition approval, validation and readiness statuses (SOT items 4 and 6)
  'pending review': 'amber', 'recommendation entered': 'blue', 'under review': 'blue',
  'pending validation': 'amber', validated: 'green', 'needs correction': 'red',
  'not started': 'gray', 'at risk': 'red', complete: 'green', none: 'gray',
  expired: 'red', terminated: 'gray', 'pending renewal': 'amber', 'in negotiation': 'blue', tbd: 'amber', consolidate: 'blue', replace: 'blue', 'bulk edit': 'blue', 'wave 1': 'violet', 'wave 2': 'blue', 'wave 3': 'amber',
};

export const toneFor = (value: string): Tone => TONES[value.trim().toLowerCase()] ?? 'gray';

export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ');
