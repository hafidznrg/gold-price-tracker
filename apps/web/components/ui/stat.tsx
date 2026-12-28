import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const TONE = { gold: 'text-gold', up: 'text-up', down: 'text-down' } as const;

/** Satu angka berlabel: label 12 px, nilai 20 px, keterangan 12 px. Dipakai di dalam `cells`. */
export function Stat({
  label,
  value,
  sub,
  tone,
  marker,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: keyof typeof TONE;
  /** Penanda legenda grafik di depan label. */
  marker?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-1 p-4', className)}>
      <div className="flex items-center gap-2 text-xs text-muted">
        {marker}
        {label}
      </div>
      <div className={cn('figure text-lg', tone && TONE[tone])}>{value}</div>
      {sub ? <div className="text-xs text-muted">{sub}</div> : null}
    </div>
  );
}
