import express, { Router, type Response } from 'express';
import { ALL_MODULES } from '../data/demoUsers.js';
import { requireAdmin, requireAuth } from '../middleware/requireAuth.js';
import { toProfile } from '../services/userStore.js';
import type { ModuleKey, UserRecord } from '../types.js';
import { overview } from '../workstreams/overview.js';
import { excelSyncStatus, syncExcelFolders } from '../workstreams/excelSync.js';
import { dataVersion, DataError, getRows, importRows, resetFromSpreadsheets, sourceOf, summary, updateRows, type ImportMode } from '../workstreams/store.js';

/**
 * Workstream data API.
 * - Rows are returned only for workstreams the user can open; for the rest only a summary
 *   (counts and totals), which the Overall Completeness dashboard shows to everyone.
 * - Saving and importing need Editor access to that workstream (administrators: all).
 */
export const dataRouter = Router();
dataRouter.use(express.json({ limit: '5mb' }));
dataRouter.use(requireAuth);

const canOpen = (u: UserRecord, k: ModuleKey) => toProfile(u).modules.includes(k);
const canEdit = (u: UserRecord, k: ModuleKey) => u.accessLevel === 'Administrator' || u.moduleAccess[k] === 'Editor';

function moduleParam(res: Response, value: string | undefined): ModuleKey | null {
  if (ALL_MODULES.includes(value as ModuleKey)) return value as ModuleKey;
  res.status(404).json({ error: 'Unknown workstream.' });
  return null;
}

function rowsBody(body: unknown, max = 5000): Record<string, unknown>[] {
  const rows = (body as { rows?: unknown })?.rows;
  if (!Array.isArray(rows) || rows.length > max || rows.some((r) => !r || typeof r !== 'object' || Array.isArray(r))) {
    throw new DataError('Send a list of records.');
  }
  return rows as Record<string, unknown>[];
}

function fail(res: Response, err: unknown, next: (e: unknown) => void) {
  if (err instanceof DataError) res.status(err.status).json({ error: err.message });
  else next(err);
}

dataRouter.get('/', (req, res) => {
  const modules = Object.fromEntries(
    ALL_MODULES.map((k) => [k, { rows: canOpen(req.user!, k) ? getRows(k) : null, summary: summary(k), ...sourceOf(k) }]),
  );
  res.json({ modules });
});

/** Lightweight check the app polls: `version` changes whenever data is saved (including an Excel sync). */
dataRouter.get('/sync', (_req, res) => {
  res.json({ version: dataVersion(), excel: excelSyncStatus() });
});

/** Integration-wide counts for the Overall Completeness dashboard (no records), for every signed-in user. */
dataRouter.get('/overview', (_req, res) => {
  res.json(overview());
});

dataRouter.patch('/:module', async (req, res, next) => {
  const key = moduleParam(res, req.params.module);
  if (!key) return;
  if (!canEdit(req.user!, key)) {
    res.status(403).json({ error: 'You can view this workstream but not edit it.' });
    return;
  }
  try {
    const saved = await updateRows(key, rowsBody(req.body), req.user!.name);
    console.log(`[data] ${req.user!.username} updated ${saved.length} ${key} record(s)`);
    res.json({ rows: saved });
  } catch (err) {
    fail(res, err, next);
  }
});

dataRouter.post('/:module/import', async (req, res, next) => {
  const key = moduleParam(res, req.params.module);
  if (!key) return;
  if (!canEdit(req.user!, key)) {
    res.status(403).json({ error: 'You can view this workstream but not import into it.' });
    return;
  }
  try {
    const mode = (req.body as { mode?: unknown })?.mode as ImportMode;
    if (mode !== 'upsert' && mode !== 'replace') throw new DataError('Choose an import mode.');
    const result = await importRows(key, rowsBody(req.body), mode, req.user!.name);
    console.log(`[data] ${req.user!.username} imported into ${key}: ${result.added} added, ${result.updated} updated (${mode})`);
    res.json(result);
  } catch (err) {
    fail(res, err, next);
  }
});

dataRouter.post('/reset', requireAdmin, async (req, res, next) => {
  try {
    await resetFromSpreadsheets();
    await syncExcelFolders({ immediate: true, force: true }); // files in backend/excel win over the mock-data seed
    console.log(`[data] ${req.user!.username} reset all workstream data from the spreadsheets`);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});
