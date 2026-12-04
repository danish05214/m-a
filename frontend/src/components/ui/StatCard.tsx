import { useReveal } from '../../hooks/useReveal';
import type { Stat } from '../../types';
import { cn } from '../../utils/format';
import { AnimatedValue } from './AnimatedValue';

const ACCENT: Record<NonNullable<Stat['tone']>, string> = {
  brand: 'bg-brand-500',
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  blue: 'bg-sky-500',
};

/**
 * KPI card. With `animate`, it fades up (after `delay` ms, for a staggered row) and its number counts up
 * the first time it comes into view.
 */
export function StatCard({ stat, onClick, animate = false, delay = 0 }: { stat: Stat; onClick?: () => void; animate?: boolean; delay?: number }) {
  const { ref, shown } = useReveal<HTMLDivElement>();
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      ref={ref as never}
      onClick={onClick}
      style={animate ? { animationDelay: `${delay}ms` } : undefined}
      className={cn(
        'card relative overflow-hidden p-4 text-left',
        onClick && 'cursor-pointer transition hover:-translate-y-0.5 hover:shadow-md',
        animate && (shown ? 'animate-fade-up' : 'opacity-0'),
      )}
    >
      <span className={cn('absolute inset-y-0 left-0 w-1', ACCENT[stat.tone ?? 'brand'])} />
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{stat.label}</p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
        {animate ? <AnimatedValue value={stat.value} start={shown} /> : stat.value}
      </p>
      {stat.hint && <p className="mt-0.5 text-xs text-slate-500">{stat.hint}</p>}
    </Tag>
  );
}
