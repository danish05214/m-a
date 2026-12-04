import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import type { ModuleKey } from '../types.js';
import { WORKSTREAMS } from './config.js';
import { newestWorkbook, readSheet, readSheetBuffer, type Row } from './excel.js';
import { applyExcelSheet, excelHashOf, sourceOf } from './store.js';

/**
 * Keeps workstreams in step with Excel files dropped into backend/excel/<folder>.
 * Each folder is checked every few seconds; when its .xlsx is added or saved, the changes are applied
 * (see applyExcelSheet). The newest .xlsx in a folder is used; Excel's "~$" lock files are ignored.
 */
export const EXCEL_FOLDERS: Partial<Record<ModuleKey, string>> = Object.fromEntries(
  Object.entries(WORKSTREAMS).flatMap(([key, w]) => (w.excelFolder ? [[key, w.excelFolder]] : [])),
);

export interface ExcelSyncStatus {
  folder: string;
  /** File currently used, if any. */
  file: string | null;
  /** When that file's changes were last applied. */
  syncedAt: string | null;
  /** Why the last attempt failed (the workstream keeps its previous data). */
  error: string | null;
}

const root = () => path.resolve(config.excelDir);
const status = new Map<ModuleKey, ExcelSyncStatus>();
/** name|modified|size of the file version last handled, per workstream. */
const handled = new Map<ModuleKey, string>();
/** A changed file is applied once it looks the same on two checks in a row (so it isn't read mid-save). */
const pending = new Map<ModuleKey, string>();

const keys = () => Object.keys(EXCEL_FOLDERS) as ModuleKey[];

/** First connection: compare against the original mock-data file, so edits already made in the app are kept. */
async function seedBaseline(key: ModuleKey): Promise<Row[] | undefined> {
  const file = path.resolve(config.mockDataDir, WORKSTREAMS[key].file);
  if (!existsSync(file)) return undefined;
  try {
    return (await readSheet(file, WORKSTREAMS[key].headerKeys)).rows;
  } catch {
    return undefined;
  }
}

async function checkOne(key: ModuleKey, immediate: boolean) {
  const folder = EXCEL_FOLDERS[key]!;
  const current: ExcelSyncStatus = status.get(key) ?? { folder, file: null, syncedAt: null, error: null };
  status.set(key, current);

  const wb = await newestWorkbook(path.join(root(), folder));
  if (!wb) {
    Object.assign(current, { file: null, error: null });
    return;
  }
  const sig = `${wb.name}|${wb.mtimeMs}|${wb.size}`;
  if (handled.get(key) === sig) return;
  if (!immediate && pending.get(key) !== sig) {
    pending.set(key, sig); // wait for the next check to be sure the save has finished
    return;
  }
  pending.delete(key);

  let data: Buffer;
  try {
    data = await readFile(wb.full);
  } catch (err) {
    current.error = `Couldn't open ${wb.name} (${(err as NodeJS.ErrnoException).code ?? 'read error'}) — will retry.`;
    return; // not marked handled, so it's tried again
  }
  handled.set(key, sig);
  current.file = wb.name;

  const hash = createHash('sha256').update(data).digest('hex');
  if (hash === excelHashOf(key)) {
    current.error = null;
    return; // same content as last time (e.g. the file was only re-saved or synced by OneDrive)
  }
  try {
    const sheet = await readSheetBuffer(data, wb.name, WORKSTREAMS[key].headerKeys);
    let fallback: Row[] | undefined;
    if (!excelHashOf(key)) {
      // First sync of this workstream: compare with the original mock-data file if there is one; otherwise, if this is
      // the same file the data was loaded from and it hasn't been saved since, there is nothing new to apply.
      const loaded = sourceOf(key);
      const unchangedSinceLoad = loaded.source === wb.name && wb.mtimeMs <= Date.parse(loaded.loadedAt);
      fallback = (await seedBaseline(key)) ?? (unchangedSinceLoad ? sheet.rows : undefined);
    }
    const r = await applyExcelSheet(key, sheet, wb.name, hash, fallback);
    Object.assign(current, { syncedAt: new Date().toISOString(), error: null });
    console.log(
      `[excel] ${key}: synced ${folder}/${wb.name} — ` +
        (r.replaced ? `${r.added} records loaded (replaced)` : `${r.added} added, ${r.updated} updated, ${r.removed} removed`),
    );
  } catch (err) {
    current.error = err instanceof Error ? err.message : String(err);
    console.warn(`[excel] ${key}: ${folder}/${wb.name} not applied — ${current.error}`);
  }
}

let running = false;
/** Checks every folder once. `force` re-applies files even if they were handled already (used after an admin reset). */
export async function syncExcelFolders({ immediate = false, force = false } = {}): Promise<void> {
  if (running) return;
  running = true;
  try {
    if (force) handled.clear();
    for (const key of keys()) {
      try {
        await checkOne(key, immediate);
      } catch (err) {
        console.warn(`[excel] ${key}: check failed —`, err);
      }
    }
  } finally {
    running = false;
  }
}

export const excelSyncStatus = (): Partial<Record<ModuleKey, ExcelSyncStatus>> => Object.fromEntries(status);

let timer: NodeJS.Timeout | undefined;
/** Creates the folders if needed, applies any files there now, then keeps checking. */
export async function startExcelSync(): Promise<void> {
  for (const folder of Object.values(EXCEL_FOLDERS)) await mkdir(path.join(root(), folder!), { recursive: true });
  console.log(`[excel] Watching ${root()} (${Object.values(EXCEL_FOLDERS).join(', ')}) every ${config.excelPollSeconds}s`);
  await syncExcelFolders({ immediate: true });
  timer = setInterval(() => void syncExcelFolders(), config.excelPollSeconds * 1000);
}

export function stopExcelSync(): void {
  if (timer) clearInterval(timer);
}
