import { MODULE_LIST } from '../config/modules';
import type { Summary } from '../services/dataApi';
import type { ColumnDef, ModuleConfig, ModuleKey, Row } from '../types';

export interface FieldStat {
  key: string;
  label: string;
  filled: number;
  blank: number;
  /** 0–100 */
  pct: number;
}

export interface ModuleCompleteness {
  module: ModuleConfig;
  records: number;
  /** 0–100, share of filled cells across tracked fields */
  pct: number;
  filledCells: number;
  totalCells: number;
  /** Records missing any identifier field (e.g. the link to a vendor). */
  missingIdRows: number;
  fields: FieldStat[];
}

export interface ActionItem {
  module: ModuleConfig;
  field: string;
  label: string;
  count: number;
}

const isBlank = (v: string | undefined) => !v || !v.trim();

/**
 * Fields that count toward completeness: every column except the record ID, any excluded ones and checkboxes
 * (an unticked checkbox is an answer, not missing data).
 */
export function trackedColumns(cfg: ModuleConfig): ColumnDef[] {
  const exclude = new Set([cfg.idKey, ...(cfg.completeness?.exclude ?? [])]);
  return cfg.columns.filter((c) => !exclude.has(c.key) && c.type !== 'checkbox');
}

export function isTracked(cfg: ModuleConfig, key: string): boolean {
  return trackedColumns(cfg).some((c) => c.key === key);
}

export function moduleCompleteness(cfg: ModuleConfig, rows: Row[]): ModuleCompleteness {
  const cols = trackedColumns(cfg);
  const fields = cols.map((c) => {
    const filled = rows.filter((r) => !isBlank(r[c.key])).length;
    return { key: c.key, label: c.label, filled, blank: rows.length - filled, pct: rows.length ? (filled / rows.length) * 100 : 0 };
  });
  const filledCells = fields.reduce((t, f) => t + f.filled, 0);
  const totalCells = cols.length * rows.length;
  const idKeys = cfg.completeness?.identifierKeys ?? [];
  return {
    module: cfg,
    records: rows.length,
    pct: totalCells ? (filledCells / totalCells) * 100 : 0,
    filledCells,
    totalCells,
    missingIdRows: rows.filter((r) => idKeys.some((k) => isBlank(r[k]))).length,
    fields: fields.sort((a, b) => a.pct - b.pct || a.label.localeCompare(b.label)),
  };
}

/** The same figures from a server summary (for workstreams whose rows the user can't see). */
export function summaryCompleteness(cfg: ModuleConfig, s: Summary): ModuleCompleteness {
  const cols = trackedColumns(cfg);
  const fields = cols.map((c) => {
    const filled = Math.min(s.filled[c.key] ?? 0, s.records);
    return { key: c.key, label: c.label, filled, blank: s.records - filled, pct: s.records ? (filled / s.records) * 100 : 0 };
  });
  const filledCells = fields.reduce((t, f) => t + f.filled, 0);
  const totalCells = cols.length * s.records;
  return {
    module: cfg,
    records: s.records,
    pct: totalCells ? (filledCells / totalCells) * 100 : 0,
    filledCells,
    totalCells,
    missingIdRows: s.missingIdRows,
    fields: fields.sort((a, b) => a.pct - b.pct || a.label.localeCompare(b.label)),
  };
}

/** Every workstream: from rows where the user has them, otherwise from the server summary. */
export function allCompleteness(data: Record<ModuleKey, Row[]>, summaries: Partial<Record<ModuleKey, Summary>> = {}, hasRows: (k: ModuleKey) => boolean = () => true) {
  const modules = MODULE_LIST.map((m) => {
    const s = summaries[m.key];
    return !hasRows(m.key) && s ? summaryCompleteness(m, s) : moduleCompleteness(m, data[m.key]);
  });
  const filled = modules.reduce((t, m) => t + m.filledCells, 0);
  const total = modules.reduce((t, m) => t + m.totalCells, 0);
  return { modules, pct: total ? (filled / total) * 100 : 0 };
}

/** Recommended fixes from completeness figures: configured actions that still have blanks, biggest first. */
export function actionsFromStats(stats: ModuleCompleteness): ActionItem[] {
  const blanks = new Map(stats.fields.map((f) => [f.key, f.blank]));
  return (stats.module.completeness?.actions ?? [])
    .map((a) => ({ module: stats.module, field: a.field, label: a.label, count: blanks.get(a.field) ?? 0 }))
    .filter((a) => a.count > 0)
    .sort((a, b) => b.count - a.count);
}

/** Recommended fixes: the configured actions that still have blank records, biggest first. */
export function actionsFor(cfg: ModuleConfig, rows: Row[]): ActionItem[] {
  return (cfg.completeness?.actions ?? [])
    .map((a) => ({ module: cfg, field: a.field, label: a.label, count: rows.filter((r) => isBlank(r[a.field])).length }))
    .filter((a) => a.count > 0)
    .sort((a, b) => b.count - a.count);
}

export type Band = 'red' | 'amber' | 'green';
/** Under 25% red, 25–75% amber, 75%+ green. */
export const bandFor = (pct: number): Band => (pct < 25 ? 'red' : pct < 75 ? 'amber' : 'green');

export const BAND_TEXT: Record<Band, string> = { red: 'text-red-700', amber: 'text-amber-700', green: 'text-emerald-700' };
export const BAND_BAR: Record<Band, string> = { red: 'bg-red-600', amber: 'bg-amber-500', green: 'bg-emerald-600' };
export const BAND_STROKE: Record<Band, string> = { red: '#b91c1c', amber: '#d97706', green: '#047857' };

export const formatPct = (pct: number) => `${pct >= 99.95 || pct === 0 ? Math.round(pct) : pct.toFixed(1)}%`;
