import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../utils/format';

export type TooltipSide = 'right' | 'top';
export interface TooltipPos { top: number; left: number; side: TooltipSide }

/** Anchor point for a tooltip next to an element. */
export function tooltipPos(el: Element, side: TooltipSide = 'right'): TooltipPos {
  const r = el.getBoundingClientRect();
  return side === 'top'
    ? { top: r.top - 8, left: r.left + r.width / 2, side }
    : { top: r.top + r.height / 2, left: r.right + 12, side };
}

/** Themed tooltip bubble (brand plum, matches the sidebar), portalled to <body> so it is never clipped. */
export function TooltipBubble({ pos, children }: { pos: TooltipPos; children: ReactNode }) {
  const top = pos.side === 'top';
  return createPortal(
    <div
      role="tooltip"
      style={{ top: pos.top, left: pos.left }}
      className={cn(
        'pointer-events-none fixed z-[80] rounded-lg bg-brand-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-lg ring-1 shadow-brand-950/25 ring-white/10',
        top ? 'animate-tooltip-up max-w-xs -translate-x-1/2 -translate-y-full break-words' : 'animate-tooltip-in -translate-y-1/2 whitespace-nowrap',
      )}
    >
      <span
        className={cn(
          'absolute size-2 rotate-45 rounded-[1px] bg-brand-900',
          top ? '-bottom-1 left-1/2 -translate-x-1/2' : 'top-1/2 -left-1 -translate-y-1/2',
        )}
      />
      <span className="relative">{children}</span>
    </div>,
    document.body,
  );
}

interface TooltipProps {
  label: ReactNode;
  /** When false the tooltip is disabled and children render as-is. */
  enabled?: boolean;
  side?: TooltipSide;
  children: ReactNode;
}

/** Tooltip shown on hover and on keyboard focus. */
export function Tooltip({ label, enabled = true, side = 'right', inline = false, children }: TooltipProps & { inline?: boolean }) {
  const [pos, setPos] = useState<TooltipPos | null>(null);
  const show = (el: HTMLElement) => enabled && setPos(tooltipPos(el, side));
  const hide = () => setPos(null);
  const Wrapper = inline ? 'span' : 'div';

  return (
    <Wrapper
      onMouseEnter={(e) => show(e.currentTarget)}
      onMouseLeave={hide}
      onFocus={(e) => show(e.currentTarget)}
      onBlur={hide}
      onClick={hide}
    >
      {children}
      {enabled && pos && <TooltipBubble pos={pos}>{label}</TooltipBubble>}
    </Wrapper>
  );
}
