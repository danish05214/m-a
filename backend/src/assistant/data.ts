import type { ChatModule, FieldStat } from './types.js';

export const isBlank = (v: string | undefined) => !v || !String(v).trim();
export const pct = (n: number) => `${n >= 99.95 || n === 0 ? Math.round(n) : n.toFixed(1)}%`;

export function fieldStats(m: ChatModule): FieldStat[] {
  return m.tracked
    .map((key) => {
      const label = m.columns.find((c) => c.key === key)?.label ?? key;
      const filled = m.rows.filter((r) => !isBlank(r[key])).length;
      return { key, label, filled, blank: m.rows.length - filled, pct: m.rows.length ? (filled / m.rows.length) * 100 : 0 };
    })
    .sort((a, b) => a.pct - b.pct);
}

export function completeness(m: ChatModule) {
  const fields = fieldStats(m);
  const total = fields.length * m.rows.length;
  const filled = fields.reduce((t, f) => t + f.filled, 0);
  return {
    pct: total ? (filled / total) * 100 : 0,
    fields,
    missingIdRows: m.rows.filter((r) => m.identifierKeys.some((k) => isBlank(r[k]))).length,
  };
}

/** Only links to pages this user can open, and only to real fields. */
export function safeLink(modules: ChatModule[], to: string): boolean {
  const [path, query = ''] = to.split('?');
  if (path === '/dashboard') return !query;
  const dash = path?.match(/^\/dashboard\/([a-z]+)$/);
  if (dash) return !query && modules.some((m) => m.key === dash[1]);
  const table = path?.match(/^\/([a-z]+)$/);
  const m = table && modules.find((x) => x.key === table[1]);
  if (!m) return false;
  if (!query) return true;
  const field = new URLSearchParams(query).get('missing');
  return !!field && m.tracked.includes(field) && [...new URLSearchParams(query).keys()].length === 1;
}
