import { cn, toneFor, type Tone } from '../../utils/format';

const TONE_CLASSES: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  violet: 'bg-brand-50 text-brand-700 ring-brand-600/20',
  gray: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};
const DOT: Record<Tone, string> = {
  green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-red-500', blue: 'bg-sky-500', violet: 'bg-brand-500', gray: 'bg-slate-400',
};

export function Badge({ value, tone, className }: { value: string; tone?: Tone; className?: string }) {
  if (!value) return null;
  const t = tone ?? toneFor(value);
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap', TONE_CLASSES[t], className)}>
      <span className={cn('size-1.5 rounded-full', DOT[t])} />
      {value}
    </span>
  );
}
