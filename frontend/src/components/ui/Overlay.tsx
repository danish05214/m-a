import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/format';

/** Must match the exit animation durations in index.css. */
export const OVERLAY_EXIT_MS = 260;

interface OverlayProps {
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** 'dialog' = centred modal, 'drawer' = right slide-over panel. */
  variant?: 'dialog' | 'drawer';
  size?: 'md' | 'lg';
  /** Set to false to play the close animation; `onExited` fires when it has finished. */
  open?: boolean;
  onExited?: () => void;
}

/**
 * Accessible modal surface: portal, Esc to close, focus moved in and restored, body scroll locked.
 * Opening and closing are animated with the same easing/timing as the sidebar collapse:
 * the panel slides first, then its content fades in after a short delay.
 */
export function Overlay({ title, description, onClose, children, footer, variant = 'dialog', size = 'md', open = true, onExited }: OverlayProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const exitedRef = useRef(onExited);
  closeRef.current = onClose;
  exitedRef.current = onExited;

  // Mount: focus, Esc handler, scroll lock.
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    // Focus the panel itself so the slide-in isn't interrupted by a scroll-into-view on a field.
    panelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current();
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  // Close: wait for the exit animation, then let the parent unmount us.
  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => exitedRef.current?.(), OVERLAY_EXIT_MS);
    return () => clearTimeout(t);
  }, [open]);

  const drawer = variant === 'drawer';
  const closing = !open;

  return createPortal(
    <div className={cn('fixed inset-0 z-50 flex', drawer ? 'justify-end' : 'items-center justify-center p-4', closing && 'pointer-events-none')}>
      <div
        className={cn('absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]', closing ? 'animate-backdrop-out' : 'animate-backdrop-in')}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="overlay-title"
        className={cn(
          'relative flex flex-col bg-white shadow-2xl outline-none',
          drawer
            ? cn('h-full w-full', size === 'lg' ? 'max-w-2xl' : 'max-w-xl', closing ? 'animate-drawer-out' : 'animate-drawer-in')
            : cn('max-h-[calc(100vh-2rem)] w-full rounded-2xl', size === 'lg' ? 'max-w-3xl' : 'max-w-lg', closing ? 'animate-dialog-out' : 'animate-dialog-in'),
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div className={cn(!closing && 'animate-content-in')}>
            <h2 id="overlay-title" className="text-base font-semibold text-slate-900">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
          </div>
          <button onClick={onClose} className="-mr-2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
            <X className="size-5" />
          </button>
        </header>
        <div className={cn('flex-1 overflow-y-auto px-6 py-5', !closing && 'animate-content-in')}>{children}</div>
        {footer && (
          <footer className={cn('flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-3.5', !closing && 'animate-content-in')}>{footer}</footer>
        )}
      </div>
    </div>,
    document.body,
  );
}
