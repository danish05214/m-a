import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { ALL_MODULES } from '../data/demoUsers.js';
import type { ModuleKey } from '../types.js';
import { toKey, WORKSTREAMS } from './config.js';
import { newestWorkbook, readSheet, readSheetBuffer, type Row, type Sheet } from './excel.js';
import { fpaSample } from './fpaSample.js';

/**
 * Workstream data, saved on the server in data/workstreams.json.
 * Seeded from the spreadsheets in backend/excel/<folder> (or backend/mock-data), then kept in step
 * with backend/excel by excelSync.ts. The spreadsheets are never written to.
 */

export type ImportMode = 'upsert' | 'replace';

export interface Summary {
  records: number;
  /** Filled (non-blank) count per column. */
  filled: Record<string, number>;
  /** Records with a blank identifier column. */
  missingIdRows: number;
  /** Totals of columns whose values are all numbers. */
  sums: Record<string, number>;
}

/** When a record was last changed in the app, and by whom (not stored in the spreadsheet columns). */
export interface Change {
  at: string;
  by: string;
}

/** The last version of the workstream's Excel file that was synced (used to see what changed in Excel next time). */
interface ExcelBaseline {
  file: string;
  hash: string;
  syncedAt: string;
  rows: Row[];
}

type Store = Record<ModuleKey, Sheet & { source: string; loadedAt: string; changes?: Record<string, Change>; excel?: ExcelBaseline }>;

let store: Store | null = null;
const storeFile = () => path.resolve(config.dataDir, 'workstreams.json');
const mockDir = () => path.resolve(config.mockDataDir);

/** Goes up on every saved change, so the app can tell when to reload. */
let version = Date.now();
export const dataVersion = () => version;

let writeChain: Promise<void> = Promise.resolve();
function persist(): Promise<void> {
  version++;
  const snapshot = JSON.stringify({ version: 1, modules: store }, null, 1);
  writeChain = writeChain.then(async () => {
    await mkdir(path.dirname(storeFile()), { recursive: true });
    const tmp = `${storeFile()}.tmp`;
    await writeFile(tmp, snapshot, { encoding: 'utf8', mode: 0o600 });
    await rename(tmp, storeFile());
  });
  return writeChain;
}

/**
 * Adds the workstream's registered columns (WORKSTREAMS[key].addedHeaders) that the data doesn't have yet,
 * blank on every record, so they can be edited before the SharePoint list export includes them.
 * Returns true if anything was added.
 */
function ensureAddedColumns(key: ModuleKey, sheet: Sheet): boolean {
  const known = new Set(sheet.columns.map((c) => c.key));
  const missing = (WORKSTREAMS[key].addedHeaders ?? []).map((label) => ({ key: toKey(label), label })).filter((c) => !known.has(c.key));
  if (!missing.length) return false;
  sheet.columns.push(...missing);
  for (const r of sheet.rows) for (const c of missing) r[c.key] ??= '';
  return true;
}

/** Reads each workstream's spreadsheet: backend/excel/<folder> first, then mock-data (FP&A falls back to generated data). */
async function loadFromSpreadsheets(): Promise<Store> {
  const out = {} as Store;
  const now = new Date().toISOString();
  for (const key of ALL_MODULES) {
    const src = WORKSTREAMS[key];
    const live = src.excelFolder ? await newestWorkbook(path.resolve(config.excelDir, src.excelFolder)) : null;
    const file = live?.full ?? path.join(mockDir(), src.file);
    if (existsSync(file)) {
      const data = await readFile(file);
      const sheet = live ? await readSheetBuffer(data, live.name, src.headerKeys) : await readSheet(file, src.headerKeys);
      const label = live ? `excel/${src.excelFolder}/${live.name}` : `mock-data/${src.file}`;
      const ids = sheet.rows.map((r) => r[src.idKey]);
      if (!sheet.columns.some((c) => c.key === src.idKey)) throw new Error(`${label}: no "${src.idKey}" column (record ID).`);
      const dupes = ids.filter((id, i) => !id || ids.indexOf(id) !== i);
      if (dupes.length) throw new Error(`${label}: record IDs must be unique and not blank (problem rows: ${dupes.slice(0, 5).join(', ') || 'blank'}).`);
      ensureAddedColumns(key, sheet);
      out[key] = { ...sheet, source: live?.name ?? src.file, loadedAt: now };
      // Remember the live file as already synced, so the folder check doesn't apply it a second time.
      if (live) out[key].excel = { file: live.name, hash: createHash('sha256').update(data).digest('hex'), syncedAt: now, rows: sheet.rows };
      console.log(`[data] ${key}: ${sheet.rows.length} records, ${sheet.columns.length} columns from ${label}`);
    } else if (key === 'fpa') {
      const vendorIds = (out.vendor?.rows ?? []).map((r) => r.acquiredCompanyVendorID ?? '').filter(Boolean);
      out[key] = { ...fpaSample(vendorIds), source: 'generated sample', loadedAt: now };
      console.log('[data] fpa: no FPA.xlsx in excel/FPA or mock-data, using generated sample data');
    } else {
      out[key] = { columns: [], rows: [], source: 'missing', loadedAt: now };
      console.warn(`[data] ${key}: ${src.file} not found in excel/${src.excelFolder ?? ''} or mock-data — workstream is empty`);
    }
  }
  return out;
}

export async function initDataStore(): Promise<void> {
  try {
    const parsed = JSON.parse(await readFile(storeFile(), 'utf8')) as { modules?: Store };
    if (parsed.modules && ALL_MODULES.every((k) => parsed.modules![k])) {
      store = parsed.modules;
      console.log(`[data] Loaded workstream data from ${storeFile()}`);
      // Data saved before new columns were registered gets them (blank) now.
      const added = ALL_MODULES.filter((k) => ensureAddedColumns(k, store![k]));
      if (added.length) {
        console.log(`[data] Added new columns to: ${added.join(', ')}`);
        await persist();
      }
      return;
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }
  store = await loadFromSpreadsheets();
  await persist();
}

const get = (key: ModuleKey) => {
  if (!store) throw new Error('Data store not initialised');
  return store[key];
};

export const getRows = (key: ModuleKey): Row[] => get(key).rows;
export const getColumns = (key: ModuleKey) => get(key).columns;
export const sourceOf = (key: ModuleKey) => ({ source: get(key).source, loadedAt: get(key).loadedAt });
/** Record ID → last change made in the app (records never edited aren't listed). */
export const getChanges = (key: ModuleKey): Record<string, Change> => get(key).changes ?? {};

function markChanged(key: ModuleKey, ids: string[], by: string) {
  const mod = get(key);
  const at = new Date().toISOString();
  mod.changes ??= {};
  for (const id of ids) mod.changes[id] = { at, by };
}

const blank = (v: string | undefined) => !v || !v.trim();

export function summary(key: ModuleKey): Summary {
  const { rows, columns } = get(key);
  const filled: Record<string, number> = {};
  const sums: Record<string, number> = {};
  for (const c of columns) {
    const values = rows.map((r) => r[c.key] ?? '').filter((v) => !blank(v));
    filled[c.key] = values.length;
    if (values.length && values.every((v) => v.trim() !== '' && !Number.isNaN(Number(v)))) {
      sums[c.key] = Math.round(values.reduce((t, v) => t + Number(v), 0) * 100) / 100;
    }
  }
  const ids = WORKSTREAMS[key].identifierKeys;
  return { records: rows.length, filled, missingIdRows: rows.filter((r) => ids.some((k) => blank(r[k]))).length, sums };
}

/** Keeps only known columns, as trimmed strings. */
function clean(key: ModuleKey, input: Record<string, unknown>): Row {
  const out: Row = {};
  for (const c of get(key).columns) {
    const v = input[c.key];
    if (v !== undefined && v !== null) out[c.key] = String(v).trim().slice(0, 2000);
  }
  return out;
}

export class DataError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

/** Updates existing records (matched by record ID). Returns the saved versions. */
export async function updateRows(key: ModuleKey, incoming: Record<string, unknown>[], by: string): Promise<Row[]> {
  const mod = get(key);
  const idKey = WORKSTREAMS[key].idKey;
  const index = new Map(mod.rows.map((r, i) => [r[idKey], i]));
  const saved: Row[] = [];
  for (const raw of incoming) {
    const row = clean(key, raw);
    const i = index.get(row[idKey]);
    if (i === undefined) throw new DataError(`Record ${row[idKey] || '(no ID)'} was not found.`, 404);
    const merged = { ...mod.rows[i]!, ...row, [idKey]: mod.rows[i]![idKey]! };
    mod.rows[i] = merged;
    saved.push(merged);
  }
  markChanged(key, saved.map((r) => r[idKey]!), by);
  await persist();
  return saved;
}

/** Import: "upsert" adds new IDs and fills changed values (blank cells keep the existing value); "replace" swaps everything. */
export async function importRows(key: ModuleKey, incoming: Record<string, unknown>[], mode: ImportMode, by: string) {
  const mod = get(key);
  const idKey = WORKSTREAMS[key].idKey;
  const rows = incoming.map((r) => clean(key, r));
  const missing = rows.filter((r) => blank(r[idKey])).length;
  if (missing) throw new DataError(`${missing} row(s) have no record ID.`);
  let added = 0;
  let updated = 0;
  if (mode === 'replace') {
    const seen = new Set<string>();
    for (const r of rows) {
      if (seen.has(r[idKey]!)) throw new DataError(`Record ID ${r[idKey]} appears more than once.`);
      seen.add(r[idKey]!);
    }
    mod.rows = rows.map((r) => Object.fromEntries(mod.columns.map((c) => [c.key, r[c.key] ?? ''])));
    mod.changes = {};
    added = rows.length;
  } else {
    const index = new Map(mod.rows.map((r, i) => [r[idKey], i]));
    for (const r of rows) {
      const i = index.get(r[idKey]);
      if (i === undefined) {
        index.set(r[idKey], mod.rows.length);
        mod.rows.push(Object.fromEntries(mod.columns.map((c) => [c.key, r[c.key] ?? ''])));
        added++;
      } else {
        const merged = { ...mod.rows[i]! };
        for (const [k, v] of Object.entries(r)) if (v !== '') merged[k] = v;
        mod.rows[i] = merged;
        updated++;
      }
    }
  }
  markChanged(key, rows.map((r) => r[idKey]!), by);
  await persist();
  return { added, updated, rows: mod.rows };
}

export interface ExcelSyncResult {
  added: number;
  updated: number;
  removed: number;
  /** True when there was no earlier version to compare with, so the file replaced the workstream. */
  replaced: boolean;
}

/** Hash of the Excel file last synced into this workstream (to skip files that haven't really changed). */
export const excelHashOf = (key: ModuleKey) => get(key).excel?.hash;

/**
 * Applies a workstream's Excel file. Only what changed in Excel since the last synced version is applied:
 * - a cell changed in Excel overwrites the app's value (Excel wins);
 * - cells not changed in Excel keep any edit made in the app;
 * - rows added in Excel are added, rows deleted from Excel are deleted;
 * - new columns in Excel are added.
 * With no earlier version to compare with (and no `fallbackBase`), the file replaces the workstream.
 */
export async function applyExcelSheet(key: ModuleKey, sheet: Sheet, file: string, hash: string, fallbackBase?: Row[]): Promise<ExcelSyncResult> {
  const mod = get(key);
  const idKey = WORKSTREAMS[key].idKey;
  const idLabel = mod.columns.find((c) => c.key === idKey)?.label ?? idKey;
  if (!sheet.columns.some((c) => c.key === idKey)) throw new DataError(`${file}: no "${idLabel}" column (record ID).`);
  const ids = sheet.rows.map((r) => r[idKey] ?? '');
  const bad = ids.filter((id, i) => !id || ids.indexOf(id) !== i);
  if (bad.length) throw new DataError(`${file}: record IDs must be unique and not blank (problem rows: ${bad.slice(0, 5).join(', ') || 'blank'}).`);

  const known = new Set(mod.columns.map((c) => c.key));
  for (const c of sheet.columns) if (!known.has(c.key)) mod.columns.push(c);
  const full = (r: Row): Row => Object.fromEntries(mod.columns.map((c) => [c.key, r[c.key] ?? '']));

  const baseRows = mod.excel?.rows ?? fallbackBase;
  const result: ExcelSyncResult = { added: 0, updated: 0, removed: 0, replaced: !baseRows };
  const touched: string[] = [];

  if (!baseRows) {
    mod.rows = sheet.rows.map(full);
    mod.changes = {};
    result.added = mod.rows.length;
  } else {
    const base = new Map(baseRows.map((r) => [r[idKey], r]));
    const incoming = new Set(ids);
    // Rows deleted from Excel.
    const before = mod.rows.length;
    mod.rows = mod.rows.filter((r) => !(base.has(r[idKey]) && !incoming.has(r[idKey]!)));
    result.removed = before - mod.rows.length;
    for (const id of base.keys()) if (id && !incoming.has(id) && mod.changes) delete mod.changes[id];

    const index = new Map(mod.rows.map((r, i) => [r[idKey], i]));
    for (const row of sheet.rows) {
      const id = row[idKey]!;
      const i = index.get(id);
      if (i === undefined) {
        mod.rows.push(full(row));
        result.added++;
        touched.push(id);
        continue;
      }
      const old = base.get(id);
      const current = { ...mod.rows[i]! };
      let changed = false;
      for (const c of sheet.columns) {
        const value = row[c.key] ?? '';
        const changedInExcel = !old || value !== (old[c.key] ?? '');
        if (changedInExcel && (current[c.key] ?? '') !== value) {
          current[c.key] = value;
          changed = true;
        }
      }
      if (changed) {
        mod.rows[i] = current;
        result.updated++;
        touched.push(id);
      }
    }
  }

  if (touched.length) markChanged(key, touched, `Excel: ${file}`);
  const now = new Date().toISOString();
  mod.excel = { file, hash, syncedAt: now, rows: sheet.rows };
  mod.source = file;
  mod.loadedAt = now;
  await persist();
  return result;
}

/** Admin: throw away all edits and reload from the spreadsheets. */
export async function resetFromSpreadsheets(): Promise<void> {
  store = await loadFromSpreadsheets();
  await persist();
}
