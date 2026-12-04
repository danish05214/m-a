import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MODULE_LIST, MODULES } from '../config/modules';
import { dataApi, type Summary } from '../services/dataApi';
import type { AuditAction, AuditLog, ImportMode, ModuleKey, Row } from '../types';
import { useAuth } from './AuthContext';

/*
 * Workstream records are loaded from and saved to the server (kept in step with the Excel files in backend/excel).
 * The audit log is still kept in this browser until it moves to the server.
 */
const LOGS_KEY = 'sot-align-logs-v1';

const emptyData = (): Record<ModuleKey, Row[]> => ({ vendor: [], contract: [], it: [], fpa: [] });

type Status = 'loading' | 'ready' | 'error';

interface DataContextValue {
  /** Rows for the workstreams the user can open (empty for the others). */
  data: Record<ModuleKey, Row[]>;
  /** Counts and totals for every workstream, including ones the user can't open. */
  summaries: Partial<Record<ModuleKey, Summary>>;
  /** Where each workstream's data came from, e.g. "Contract.xlsx". */
  sources: Partial<Record<ModuleKey, string>>;
  status: Status;
  error: string | null;
  reload: () => Promise<void>;
  logs: AuditLog[];
  /** Saves edited records; resolves with the number of records that changed. */
  updateRows: (module: ModuleKey, updated: Row[], bulk?: boolean) => Promise<number>;
  importRows: (module: ModuleKey, rows: Row[], mode: ImportMode, fileName: string) => Promise<{ added: number; updated: number }>;
  /** Admin: reload every workstream from the spreadsheets (discards edits). */
  resetData: () => Promise<void>;
  /** Adds an entry to the audit log (used by User Management). */
  logEvent: (module: string, action: AuditAction, recordId: string, details: string) => void;
}

const DataContext = createContext<DataContextValue | null>(null);

function loadLogs(): AuditLog[] {
  try {
    const raw = localStorage.getItem(LOGS_KEY);
    const parsed = raw ? (JSON.parse(raw) as AuditLog[]) : null;
    if (Array.isArray(parsed)) return parsed;
  } catch {
    /* storage unavailable or corrupt */
  }
  return []; // real data now — no made-up history
}

let logSeq = 0;
const newLog = (user: string, module: string, action: AuditAction, recordId: string, details: string): AuditLog => ({
  id: `${Date.now()}-${logSeq++}`,
  timestamp: new Date().toISOString(),
  user,
  module,
  action,
  recordId,
  details,
});

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [data, setData] = useState<Record<ModuleKey, Row[]>>(emptyData);
  const [summaries, setSummaries] = useState<Partial<Record<ModuleKey, Summary>>>({});
  const [sources, setSources] = useState<Partial<Record<ModuleKey, string>>>({});
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>(loadLogs);
  const dataRef = useRef(data);
  dataRef.current = data;
  // Audit entries are attributed to the signed-in user.
  const actorRef = useRef('Unknown user');
  actorRef.current = user?.name ?? 'Unknown user';

  useEffect(() => {
    try {
      localStorage.setItem(LOGS_KEY, JSON.stringify(logs.slice(0, 2000)));
    } catch {
      /* ignore quota / private-mode errors */
    }
  }, [logs]);

  const addLogs = useCallback((entries: AuditLog[]) => entries.length && setLogs((l) => [...entries, ...l]), []);

  const reload = useCallback(async () => {
    setStatus((s) => (s === 'ready' ? s : 'loading'));
    setError(null);
    try {
      const modules = await dataApi.load();
      const next = emptyData();
      const sums: Partial<Record<ModuleKey, Summary>> = {};
      const src: Partial<Record<ModuleKey, string>> = {};
      for (const m of MODULE_LIST) {
        next[m.key] = modules[m.key]?.rows ?? [];
        sums[m.key] = modules[m.key]?.summary;
        src[m.key] = modules[m.key]?.source;
      }
      setData(next);
      setSummaries(sums);
      setSources(src);
      setStatus('ready');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t load the data.');
      setStatus('error');
    }
  }, []);

  // Load (or reload) whenever a different user signs in; clear on sign-out.
  useEffect(() => {
    if (!user) {
      setData(emptyData());
      setSummaries({});
      setStatus('loading');
      return;
    }
    void reload();
  }, [user?.username, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  // Pick up changes saved on the server by others or by the Excel folder sync (backend/excel/*).
  const versionRef = useRef<number | null>(null);
  useEffect(() => {
    if (!user) {
      versionRef.current = null;
      return;
    }
    let stopped = false;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const { version } = await dataApi.syncStatus();
        if (stopped) return;
        if (versionRef.current !== null && versionRef.current !== version) await reload();
        versionRef.current = version;
      } catch {
        /* offline or signed out — try again next time */
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), 10_000);
    const onVisible = () => void check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.username, reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateRows = useCallback(
    async (module: ModuleKey, updated: Row[], bulk = false) => {
      const cfg = MODULES[module];
      const before = new Map(dataRef.current[module].map((r) => [r[cfg.idKey], r]));
      const changed = updated.filter((n) => {
        const old = before.get(n[cfg.idKey]);
        return old && cfg.columns.some((c) => (old[c.key] ?? '') !== (n[c.key] ?? ''));
      });
      if (!changed.length) return 0;

      const saved = await dataApi.update(module, changed);
      const byId = new Map(saved.map((r) => [r[cfg.idKey], r]));
      setData((d) => ({ ...d, [module]: d[module].map((r) => byId.get(r[cfg.idKey]) ?? r) }));
      addLogs(
        changed.map((n) => {
          const old = before.get(n[cfg.idKey])!;
          const details = cfg.columns
            .filter((c) => (old[c.key] ?? '') !== (n[c.key] ?? ''))
            .map((c) => `${c.label}: "${old[c.key] ?? ''}" → "${n[c.key] ?? ''}"`)
            .join('; ');
          return newLog(actorRef.current, cfg.title, bulk ? 'Bulk Edit' : 'Edit', n[cfg.idKey]!, details);
        }),
      );
      return changed.length;
    },
    [addLogs],
  );

  const importRows = useCallback(
    async (module: ModuleKey, incoming: Row[], mode: ImportMode, fileName: string) => {
      const cfg = MODULES[module];
      const { added, updated, rows } = await dataApi.import(module, incoming, mode);
      setData((d) => ({ ...d, [module]: rows }));
      const details =
        mode === 'replace'
          ? `Replaced all records with ${incoming.length} row(s) from ${fileName}`
          : `Imported ${incoming.length} row(s) from ${fileName}: ${added} added, ${updated} updated`;
      addLogs([newLog(actorRef.current, cfg.title, 'Import', '—', details)]);
      return { added, updated };
    },
    [addLogs],
  );

  const resetData = useCallback(async () => {
    await dataApi.reset();
    await reload();
    addLogs([newLog(actorRef.current, 'All', 'Reset', '—', 'All workstream data reloaded from the Excel files')]);
  }, [reload, addLogs]);

  const logEvent = useCallback(
    (module: string, action: AuditAction, recordId: string, details: string) => addLogs([newLog(actorRef.current, module, action, recordId, details)]),
    [addLogs],
  );

  const value = useMemo(
    () => ({ data, summaries, sources, status, error, reload, logs, updateRows, importRows, resetData, logEvent }),
    [data, summaries, sources, status, error, reload, logs, updateRows, importRows, resetData, logEvent],
  );
  return <DataContext value={value}>{children}</DataContext>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside <DataProvider>');
  return ctx;
}
