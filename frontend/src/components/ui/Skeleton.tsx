import type { CSSProperties, ReactNode } from 'react';
import { cn } from '../../utils/format';

/** Base shimmer block. */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <div
      aria-hidden="true"
      style={style}
      className={cn(
        'relative overflow-hidden rounded-md bg-slate-200/70',
        'after:absolute after:inset-0 after:-translate-x-full after:animate-shimmer',
        'after:bg-linear-to-r after:from-transparent after:via-white/60 after:to-transparent',
        className,
      )}
    />
  );
}

/** Wrapper that announces loading to screen readers. */
export function LoadingRegion({ label = 'Loading…', children }: { label?: string; children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function PageHeaderSkeleton({ withActions = true }: { withActions?: boolean }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex items-center gap-3.5">
        <Skeleton className="size-11 rounded-xl" />
        <div className="space-y-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-72 max-w-[60vw]" />
        </div>
      </div>
      {withActions && (
        <div className="flex gap-2">
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-24 rounded-lg" />
          <Skeleton className="h-9 w-20 rounded-lg" />
        </div>
      )}
    </div>
  );
}

export function StatCardsSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4', className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card space-y-2.5 p-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 8, columns = 7, selectable = true }: { rows?: number; columns?: number; selectable?: boolean }) {
  const widths = ['w-20', 'w-16', 'w-32', 'w-16', 'w-28', 'w-12', 'w-24', 'w-14', 'w-20', 'w-16'];
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
        <Skeleton className="h-9 w-full rounded-lg lg:max-w-xs" />
        <div className="flex gap-2">
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="hidden h-9 w-28 rounded-lg sm:block" />
        </div>
      </div>
      <div className="overflow-hidden">
        <div className="flex items-center gap-6 border-b border-slate-200 bg-slate-50/80 px-4 py-3.5">
          {selectable && <Skeleton className="size-4 shrink-0 rounded" />}
          {Array.from({ length: columns }, (_, c) => <Skeleton key={c} className={cn('h-3 shrink-0', widths[c % widths.length])} />)}
        </div>
        {Array.from({ length: rows }, (_, r) => (
          <div key={r} className="flex items-center gap-6 border-b border-slate-100 px-4 py-3.5 last:border-0" style={{ opacity: 1 - r * 0.07 }}>
            {selectable && <Skeleton className="size-4 shrink-0 rounded" />}
            {Array.from({ length: columns }, (_, c) => (
              <Skeleton key={c} className={cn('h-4 shrink-0', c === 0 ? 'w-20' : widths[(c + r) % widths.length], c % 3 === 2 && 'rounded-full')} />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
        <Skeleton className="h-4 w-40" />
        <div className="flex gap-1.5">
          {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="size-8 rounded-lg" />)}
        </div>
      </div>
    </div>
  );
}

export function ModulePageSkeleton() {
  return (
    <LoadingRegion>
      <PageHeaderSkeleton />
      <StatCardsSkeleton />
      <TableSkeleton />
    </LoadingRegion>
  );
}

export function DashboardSkeleton() {
  return (
    <LoadingRegion label="Loading dashboard…">
      <PageHeaderSkeleton withActions={false} />
      <StatCardsSkeleton count={6} className="lg:grid-cols-3 xl:grid-cols-6" />
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="card p-5">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="mt-2 h-3 w-24" />
            <div className="mt-6 flex h-56 items-end gap-3">
              {[60, 85, 45, 70, 95, 55, 75].map((h, j) => (
                <Skeleton key={j} className="flex-1 rounded-t-md rounded-b-none" style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}

export function HomeSkeleton() {
  return (
    <LoadingRegion label="Loading home…">
      <div className="space-y-8">
        <div className="rounded-3xl bg-linear-to-br from-brand-700 via-brand-800 to-brand-950 px-6 py-8 sm:px-10 sm:py-10">
          <div className="h-6 w-44 animate-pulse rounded-full bg-white/15" />
          <div className="mt-5 h-9 w-80 max-w-full animate-pulse rounded-lg bg-white/15" />
          <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-white/10" />
          <div className="mt-8 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => <div key={i} className="h-[70px] animate-pulse rounded-2xl bg-white/10" />)}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="card space-y-3 p-5">
              <Skeleton className="size-11 rounded-xl" />
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="mt-4 h-1.5 w-full rounded-full" />
              <Skeleton className="h-4 w-28" />
            </div>
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-5">
          {[3, 2].map((span, i) => (
            <div key={i} className={cn('card p-5', span === 3 ? 'lg:col-span-3' : 'lg:col-span-2')}>
              <Skeleton className="h-5 w-36" />
              <div className="mt-5 space-y-4">
                {Array.from({ length: 5 }, (_, j) => (
                  <div key={j} className="flex items-center gap-3">
                    <Skeleton className="size-8 shrink-0 rounded-full" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-3/4" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </LoadingRegion>
  );
}

/** Small inline spinner, inherits text colour. */
export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn('inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent', className)} />;
}
