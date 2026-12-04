import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { COLUMN_PAGES, type ColumnPageKey } from '../config/modules';
import type { ColumnDef } from '../types';

// v3: every spreadsheet column is shown by default.
const STORAGE_KEY = 'sot-align-columns-v3';

export type ColumnPrefs = Record<ColumnPageKey, string[]>;

export const defaultColumnPrefs = (): ColumnPrefs =>
  Object.fromEntries(COLUMN_PAGES.map((p) => [p.key, p.columns.filter((c) => !c.defaultHidden).map((c) => c.key)])) as ColumnPrefs;

/** Load saved prefs, dropping unknown keys and always keeping each page's locked column. */
function load(): ColumnPrefs {
  const prefs = defaultColumnPrefs();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<ColumnPrefs> | null;
    if (saved) {
      for (const page of COLUMN_PAGES) {
        const keys = saved[page.key];
        if (!Array.isArray(keys)) continue;
        const valid = new Set(page.columns.map((c) => c.key));
        prefs[page.key] = [...new Set([page.lockedKey, ...keys.filter((k) => valid.has(k))])];
      }
    }
  } catch {
    /* ignore corrupt or unavailable storage */
  }
  return prefs;
}

interface SettingsValue {
  columnPrefs: ColumnPrefs;
  saveColumnPrefs: (prefs: ColumnPrefs) => void;
}

const SettingsContext = createContext<SettingsValue | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [columnPrefs, setColumnPrefs] = useState<ColumnPrefs>(load);

  const saveColumnPrefs = useCallback((prefs: ColumnPrefs) => {
    setColumnPrefs(prefs);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(() => ({ columnPrefs, saveColumnPrefs }), [columnPrefs, saveColumnPrefs]);
  return <SettingsContext value={value}>{children}</SettingsContext>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}

/** Columns to display for a page, in their configured order. */
export function useVisibleColumns(page: ColumnPageKey, columns: ColumnDef[]): ColumnDef[] {
  const { columnPrefs } = useSettings();
  return useMemo(() => {
    const visible = new Set(columnPrefs[page]);
    return columns.filter((c) => visible.has(c.key));
  }, [columnPrefs, page, columns]);
}
