'use client';

import { Info } from 'lucide-react';
import { type ReactNode, useId, useRef, useState } from 'react';
import { useDismiss } from '@/components/use-dismiss';
import { useViewportClamp } from '@/components/use-viewport-clamp';
import { cn } from '@/lib/utils';

/**
 * Tombol ⓘ yang membuka panel di tempatnya tanpa menggeser tata letak; menutup saat klik di luar
 * atau Escape. Area tekan 44 px (margin negatif menjaga jarak visual). Isi selalu ada di DOM agar
 * atribusi terbaca (FR-26, D-48), kecuali `lazy`.
 */
export function InfoPopover({
  label,
  ariaLabel,
  children,
  align = 'left',
  side = 'bottom',
  lazy = false,
  className,
}: {
  label?: ReactNode;
  ariaLabel: string;
  children: ReactNode;
  align?: 'left' | 'right';
  side?: 'top' | 'bottom';
  /** Isi baru dirender saat dibuka. */
  lazy?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useViewportClamp(panelRef, open);
  useDismiss(boxRef, open, () => setOpen(false));
  return (
    <div ref={boxRef} className={cn('relative inline-flex', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={label ? undefined : ariaLabel}
        title={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          '-my-3 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-control text-xs text-muted hover:text-text',
          !label && '-mx-3 w-11',
        )}
      >
        <Info aria-hidden="true" />
        {label}
      </button>
      {lazy && !open ? null : (
        <div
          ref={panelRef}
          id={panelId}
          role="note"
          hidden={!open}
          className={cn(
            'absolute z-30 flex w-[min(360px,calc(100vw-64px))] flex-col gap-2 rounded-control border border-line bg-surface p-4 text-left text-xs font-normal text-muted shadow-pop [&[hidden]]:hidden',
            side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2',
            align === 'left' ? 'left-0' : 'right-0',
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/** Daftar butir di dalam popover. */
export function InfoList({ children }: { children: ReactNode }) {
  return <ul className="m-0 flex list-disc flex-col gap-1 pl-4">{children}</ul>;
}

/** Daftar label–nilai dua kolom di dalam popover: label pucat, nilai terang. */
export function InfoRows({ rows }: { rows: readonly (readonly [ReactNode, ReactNode])[] }) {
  return (
    <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
      {rows.map(([k, v], i) => (
        <div key={i} className="contents">
          <dt>{k}</dt>
          <dd className="m-0 text-text">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
