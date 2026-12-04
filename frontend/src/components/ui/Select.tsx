import { Check, ChevronDown } from 'lucide-react';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { cn, toneFor, type Tone } from '../../utils/format';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: (string | SelectOption)[];
  placeholder?: string;
  id?: string;
  disabled?: boolean;
  invalid?: boolean;
  size?: 'sm' | 'md';
  /** Highlight the trigger (e.g. an active filter). */
  highlighted?: boolean;
  /** Show a coloured status dot next to known status values. */
  withTone?: boolean;
  /** Muted label shown before the value in the trigger, e.g. "Priority: High". */
  prefix?: string;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

const DOT: Record<Tone, string> = {
  green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-red-500', blue: 'bg-sky-500', violet: 'bg-brand-500', gray: 'bg-slate-300',
};
const OPTION_H = 36;
const MAX_H = 280;

/**
 * Fully styled, accessible dropdown (combobox + listbox pattern).
 * The menu renders in a portal so it is never clipped by drawers/tables, and flips upward when space is short.
 */
export function Select({
  value, onChange, options, placeholder = 'Select…', id, disabled, invalid, size = 'md', highlighted, withTone, prefix, className,
  'aria-label': ariaLabel, 'aria-describedby': describedBy,
}: SelectProps) {
  const opts: SelectOption[] = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  const selectedIndex = opts.findIndex((o) => o.value === value);
  const selected = opts[selectedIndex];

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [pos, setPos] = useState<{ left: number; width: number; top?: number; bottom?: number; maxHeight: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeahead = useRef({ text: '', at: 0 });
  const listId = useId();

  const place = useCallback(() => {
    const r = triggerRef.current?.getBoundingClientRect();
    if (!r) return;
    const wanted = Math.min(opts.length * OPTION_H + 8, MAX_H);
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const flip = below < wanted && above > below;
    const width = Math.max(r.width, 160);
    const left = Math.min(r.left, window.innerWidth - width - 8);
    setPos(flip
      ? { left, width, bottom: window.innerHeight - r.top + 6, maxHeight: Math.min(MAX_H, above) }
      : { left, width, top: r.bottom + 6, maxHeight: Math.min(MAX_H, Math.max(below, 120)) });
  }, [opts.length]);

  const openMenu = () => {
    if (disabled) return;
    place();
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };
  const closeMenu = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus({ preventScroll: true });
  };
  const choose = (i: number) => {
    const o = opts[i];
    if (o) onChange(o.value);
    closeMenu();
  };

  // Keep the menu attached while scrolling/resizing; close on outside click.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !listRef.current?.contains(t)) closeMenu(false);
    };
    const onMove = (e: Event) => {
      if (listRef.current?.contains(e.target as Node)) return;
      place();
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', onMove, true);
    window.addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', onMove, true);
      window.removeEventListener('resize', onMove);
    };
  }, [open, place]);

  // Scroll the active option into view.
  useLayoutEffect(() => {
    if (!open || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setActive((i) => Math.min(opts.length - 1, i + 1)); break;
      case 'ArrowUp': e.preventDefault(); setActive((i) => Math.max(0, i - 1)); break;
      case 'Home': e.preventDefault(); setActive(0); break;
      case 'End': e.preventDefault(); setActive(opts.length - 1); break;
      case 'Enter':
      case ' ': e.preventDefault(); choose(active); break;
      case 'Escape': e.preventDefault(); e.stopPropagation(); closeMenu(); break; // don't close the parent drawer
      case 'Tab': closeMenu(false); break;
      default:
        if (e.key.length === 1) {
          const now = Date.now();
          const ta = typeahead.current;
          ta.text = (now - ta.at < 600 ? ta.text : '') + e.key.toLowerCase();
          ta.at = now;
          const hit = opts.findIndex((o) => o.label.toLowerCase().startsWith(ta.text));
          if (hit >= 0) setActive(hit);
        }
    }
  };

  const dot = (v: string) => withTone && v ? <span className={cn('size-2 shrink-0 rounded-full', DOT[toneFor(v)])} /> : null;

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => (open ? closeMenu() : openMenu())}
        onKeyDown={onKeyDown}
        className={cn(
          'group flex w-full cursor-pointer items-center gap-2 rounded-lg border bg-white text-left shadow-xs transition duration-200 ease-out',
          // Gentle lift on hover
          !open && 'enabled:hover:-translate-y-px enabled:hover:shadow-md enabled:hover:shadow-slate-900/5 enabled:active:translate-y-0',
          'focus:outline-none focus-visible:border-brand-400 focus-visible:ring-4 focus-visible:ring-brand-100',
          'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
          size === 'sm' ? 'h-8 px-2.5 text-xs' : 'h-9 px-3 text-sm',
          open ? 'border-brand-400 ring-4 ring-brand-100' : 'border-slate-200 hover:border-slate-300',
          invalid && 'border-red-400 ring-red-100',
          highlighted && !open && 'border-brand-300 bg-brand-50 text-brand-800',
          className,
        )}
      >
        {dot(value)}
        <span className={cn('flex-1 truncate', !selected?.value && !highlighted && !prefix && 'text-slate-500')}>
          {prefix && <span className={cn('mr-1', highlighted ? 'text-brand-600' : 'text-slate-500')}>{prefix}:</span>}
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown className={cn('size-4 shrink-0 text-slate-400 transition-transform duration-200', open && 'rotate-180 text-brand-500')} />
      </button>

      {open && pos &&
        createPortal(
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.maxHeight }}
            className={cn(
              'fixed z-[90] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/10 ring-1 ring-black/[0.02]',
              pos.bottom !== undefined ? 'animate-dropdown-up origin-bottom' : 'animate-dropdown-down origin-top',
            )}
          >
            {opts.map((o, i) => {
              const isSelected = o.value === value;
              return (
                <li
                  key={o.value || '__empty'}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()} // keep focus on the trigger
                  onClick={() => choose(i)}
                  className={cn(
                    'group/opt flex h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm transition-colors select-none',
                    i === active ? 'bg-brand-50 text-brand-900' : 'text-slate-700',
                    isSelected && 'font-medium',
                    !o.value && 'text-slate-500 italic',
                  )}
                >
                  {/* Hover: label nudges right, dot and check pop slightly */}
                  <span className="flex min-w-0 flex-1 items-center gap-2 transition-transform duration-150 ease-out group-hover/opt:translate-x-1">
                    {o.value && withTone && <span className={cn('size-2 shrink-0 rounded-full transition-transform duration-150 group-hover/opt:scale-125', DOT[toneFor(o.value)])} />}
                    <span className="truncate">{o.label}</span>
                  </span>
                  {isSelected && <Check className="size-4 shrink-0 text-brand-600 transition-transform duration-150 group-hover/opt:scale-110" />}
                </li>
              );
            })}
          </ul>,
          document.body,
        )}
    </>
  );
}
