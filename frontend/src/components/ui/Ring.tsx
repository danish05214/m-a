import { useReveal } from '../../hooks/useReveal';

/** Circular progress gauge. `pct` is 0–100. It sweeps from 0 the first time it comes into view. */
export function Ring({ pct, color, size = 56, stroke = 9, track = '#f1f5f9', label }: { pct: number; color: string; size?: number; stroke?: number; track?: string; label: string }) {
  const r = 36 - stroke / 2 - 1;
  const c = 2 * Math.PI * r;
  const { ref, shown } = useReveal<SVGSVGElement>();
  const dash = shown ? (Math.max(0, Math.min(100, pct)) / 100) * c : 0;
  return (
    <svg ref={ref} width={size} height={size} viewBox="0 0 72 72" role="img" aria-label={label} className="shrink-0">
      <circle cx="36" cy="36" r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <circle
        cx="36" cy="36" r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeOpacity={dash > 0 ? 1 : 0}
        strokeDasharray={`${dash} ${c}`} transform="rotate(-90 36 36)"
        className="transition-[stroke-dasharray] duration-1000 ease-out"
      />
    </svg>
  );
}
