import ExcelJS from 'exceljs';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { toKey } from './config.js';

export type Row = Record<string, string>;

export interface Sheet {
  columns: { key: string; label: string }[];
  rows: Row[];
}

/** Excel cell → the string the app stores (dates as YYYY-MM-DD, numbers to 2 decimals). */
function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'number') return String(Math.round(value * 100) / 100);
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'object') {
    if ('richText' in value) return value.richText.map((t) => t.text).join('').trim();
    if ('result' in value) return cellText(value.result as ExcelJS.CellValue);
    if ('text' in value) return String(value.text).trim();
    if ('error' in value) return '';
  }
  return String(value).trim();
}

/** Reads the first sheet: row 1 = headers, every following non-empty row = a record. */
export async function readSheet(path: string, headerKeys?: Record<string, string>): Promise<Sheet> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path);
  return sheetFrom(workbook, path, headerKeys);
}

/** Same as readSheet, for a file already read into memory (used by the Excel folder sync). */
export async function readSheetBuffer(data: Buffer, name: string, headerKeys?: Record<string, string>): Promise<Sheet> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(data as unknown as ArrayBuffer);
  return sheetFrom(workbook, name, headerKeys);
}

/** `headerKeys` maps a header to its column key where that isn't toKey(header). */
function sheetFrom(workbook: ExcelJS.Workbook, name: string, headerKeys?: Record<string, string>): Sheet {
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error(`${name} has no sheets`);

  const columns: { key: string; label: string; index: number }[] = [];
  const used = new Set<string>();
  sheet.getRow(1).eachCell({ includeEmpty: false }, (cell, index) => {
    const label = cellText(cell.value);
    if (!label) return;
    const base = headerKeys?.[label] ?? toKey(label);
    let key = base;
    for (let n = 2; used.has(key); n++) key = `${base}${n}`; // duplicate headers
    used.add(key);
    columns.push({ key, label, index });
  });

  const rows: Row[] = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const record: Row = {};
    for (const c of columns) record[c.key] = cellText(row.getCell(c.index).value);
    if (Object.values(record).some((v) => v)) rows.push(record);
  });

  return { columns: columns.map(({ key, label }) => ({ key, label })), rows };
}

/** Newest .xlsx in a folder (Excel's "~$" lock files and hidden files ignored), or null if none / no folder. */
export async function newestWorkbook(dir: string): Promise<{ name: string; full: string; mtimeMs: number; size: number } | null> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw err;
  }
  let best: { name: string; full: string; mtimeMs: number; size: number } | null = null;
  for (const e of entries) {
    if (!e.isFile() || !/\.xlsx$/i.test(e.name) || e.name.startsWith('~$') || e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    const s = await stat(full).catch(() => null);
    if (s && (!best || s.mtimeMs > best.mtimeMs)) best = { name: e.name, full, mtimeMs: s.mtimeMs, size: s.size };
  }
  return best;
}
