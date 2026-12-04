import { Check, Columns3, Lock, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { type ColumnPage, type ColumnPageKey } from '../../config/modules';
import { defaultColumnPrefs, useSettings, type ColumnPrefs } from '../../context/SettingsContext';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../utils/format';
import { Button } from '../ui/Button';
import { Overlay } from '../ui/Overlay';

interface Props {
  open: boolean;
  onClose: () => void;
  onExited: () => void;
  /** Pages the signed-in user may configure. */
  pages: ColumnPage[];
  /** Page to show first (usually the page the user is on). */
  initialPage?: ColumnPageKey;
}

/** Settings → Columns: choose which columns each page's table shows. Changes apply on Save. */
export function ColumnSettings({ open, onClose, onExited, initialPage, pages }: Props) {
  const { columnPrefs, saveColumnPrefs } = useSettings();
  const toast = useToast();
  const [draft, setDraft] = useState<ColumnPrefs>(() => structuredClone(columnPrefs));
  const [pageKey, setPageKey] = useState<ColumnPageKey>(initialPage ?? pages[0]!.key);

  const page = pages.find((p) => p.key === pageKey) ?? pages[0]!;
  const visible = new Set(draft[pageKey]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(columnPrefs);
  const defaults = defaultColumnPrefs();

  /** Store keys in config order so the table keeps a predictable column order. */
  const setVisible = (keys: Set<string>) =>
    setDraft((d) => ({ ...d, [pageKey]: page.columns.map((c) => c.key).filter((k) => keys.has(k)) }));

  const toggle = (key: string) => {
    if (key === page.lockedKey) return;
    const next = new Set(visible);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setVisible(next);
  };

  const save = () => {
    saveColumnPrefs(draft);
    toast('Column settings saved.');
    onClose();
  };

  return (
    <Overlay
      variant="drawer"
      size="lg"
      open={open}
      onExited={onExited}
      onClose={onClose}
      title="Settings"
      description="Choose which columns appear in each page’s table."
      footer={
        <>
          <Button variant="ghost" className="mr-auto" onClick={() => setDraft(defaults)}>
            <RotateCcw /> Reset all
          </Button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={!dirty}>Save changes</Button>
        </>
      }
    >
      <div className="flex flex-col gap-5 sm:flex-row">
        {/* Page tabs */}
        <nav className="-mx-1 flex shrink-0 gap-1 overflow-x-auto px-1 pb-1 sm:mx-0 sm:w-56 sm:flex-col sm:overflow-visible sm:px-0" aria-label="Pages" role="tablist">
          <p className="hidden px-3 pb-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase sm:block">Pages</p>
          {pages.map((p) => {
            const active = p.key === pageKey;
            return (
              <button
                key={p.key}
                role="tab"
                aria-selected={active}
                onClick={() => setPageKey(p.key)}
                className={cn(
                  'flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm whitespace-nowrap transition-colors',
                  active ? 'bg-brand-50 font-medium text-brand-800 ring-1 ring-brand-100' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                )}
              >
                <p.icon className={cn('size-4 shrink-0', active ? 'text-brand-600' : 'text-slate-400')} />
                <span className="min-w-0 flex-1 truncate" title={p.title}>{p.title}</span>
                <span className={cn('shrink-0 text-right text-xs tabular-nums', active ? 'text-brand-600' : 'text-slate-400')}>
                  {draft[p.key].length}/{p.columns.length}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Column list */}
        <section className="min-w-0 flex-1" role="tabpanel" aria-label={`${page.title} columns`}>
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 font-semibold text-slate-900"><Columns3 className="size-4 text-brand-600" /> {page.title} columns</h3>
              <p className="text-xs text-slate-500">{visible.size} of {page.columns.length} shown</p>
            </div>
            <div className="flex gap-3 text-xs font-medium">
              <button className="text-brand-700 hover:underline" onClick={() => setVisible(new Set(page.columns.map((c) => c.key)))}>Select all</button>
              <button className="text-slate-500 hover:text-slate-800 hover:underline" onClick={() => setVisible(new Set(defaults[pageKey]))}>Default</button>
            </div>
          </div>

          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {page.columns.map((c) => {
              const locked = c.key === page.lockedKey;
              const checked = visible.has(c.key);
              return (
                <li key={c.key}>
                  <label className={cn('flex items-center gap-3 px-3.5 py-2.5 text-sm transition-colors', locked ? 'cursor-not-allowed' : 'cursor-pointer hover:bg-slate-50')}>
                    <input type="checkbox" className="peer sr-only" checked={checked} disabled={locked} onChange={() => toggle(c.key)} />
                    <span
                      aria-hidden="true"
                      className={cn(
                        'grid size-[18px] shrink-0 place-items-center rounded-md border transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100',
                        checked ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white',
                        locked && 'opacity-60',
                      )}
                    >
                      {checked && <Check className="size-3" strokeWidth={3} />}
                    </span>
                    <span className={cn('flex-1 truncate', checked ? 'text-slate-800' : 'text-slate-500')}>{c.label}</span>
                    {locked ? (
                      <span className="flex items-center gap-1 text-xs text-slate-400"><Lock className="size-3" /> Always shown</span>
                    ) : c.defaultHidden ? (
                      <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-700">Optional</span>
                    ) : null}
                  </label>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-slate-500">Settings are saved in this browser. Hidden columns keep their data and can still be edited and exported.</p>
        </section>
      </div>
    </Overlay>
  );
}
