import type { ImportMode, ModuleKey, Row } from '../types';
import { apiRequest } from './authApi';

/** Counts and totals for a workstream — all that users without access receive. */
export interface Summary {
  records: number;
  /** Filled (non-blank) count per column. */
  filled: Record<string, number>;
  missingIdRows: number;
  /** Totals of numeric columns. */
  sums: Record<string, number>;
}

export interface ModulePayload {
  /** null when the user can't open this workstream. */
  rows: Row[] | null;
  summary: Summary;
  /** Where the data came from, e.g. "Contract.xlsx" or "generated sample". */
  source: string;
  loadedAt: string;
}

/** Integration-wide counts for the Overall Completeness dashboard (no records). */
export interface Overview {
  records: number;
  edited: number;
  risks: { id: string; label: string; module: ModuleKey; count: number }[];
  dispositions: { module: ModuleKey; total: number; counts: Record<string, number> }[];
  sprints: { sprint: string; counts: Partial<Record<ModuleKey, number>> }[];
}

/** State of the backend/excel folder sync for one workstream. */
export interface ExcelSyncStatus {
  folder: string;
  file: string | null;
  syncedAt: string | null;
  error: string | null;
}

export interface SyncStatus {
  version: number;
  excel: Partial<Record<ModuleKey, ExcelSyncStatus>>;
}

/** Workstream data lives on the server (kept in step with the Excel files in backend/excel). */
export const dataApi = {
  overview: () => apiRequest<Overview>('/data/overview'),
  load: () => apiRequest<{ modules: Record<ModuleKey, ModulePayload> }>('/data').then((r) => r.modules),
  update: (module: ModuleKey, rows: Row[]) =>
    apiRequest<{ rows: Row[] }>(`/data/${module}`, { method: 'PATCH', body: JSON.stringify({ rows }) }).then((r) => r.rows),
  import: (module: ModuleKey, rows: Row[], mode: ImportMode) =>
    apiRequest<{ added: number; updated: number; rows: Row[] }>(`/data/${module}/import`, { method: 'POST', body: JSON.stringify({ rows, mode }) }),
  reset: () => apiRequest<void>('/data/reset', { method: 'POST' }),
  /** Cheap check polled by the app; `version` changes whenever data is saved on the server (including Excel syncs). */
  syncStatus: () => apiRequest<SyncStatus>('/data/sync'),
};
