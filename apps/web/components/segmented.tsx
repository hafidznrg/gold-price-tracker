'use client';

import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
}

/**
 * Pilih satu dari sedikit opsi. Satu ukuran (44 px, sejajar dengan tombol dan isian), satu baris:
 * selebar wadah di HP dan bergulir bila tidak muat. Navigasi keyboard: panah, Home, End; fokus
 * langsung memilih. `value` null = tidak ada yang terpilih.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: readonly SegmentedOption<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Label aksesibel grup. */
  label: string;
  className?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0);
  const selected = options.findIndex((o) => o.value === value);
  const tabStop = selected >= 0 && !options[selected]?.disabled ? selected : (enabled[0] ?? -1);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const pos = enabled.indexOf(index);
    let next: number | undefined;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = enabled[(pos + 1) % enabled.length];
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = enabled[(pos - 1 + enabled.length) % enabled.length];
    else if (e.key === 'Home') next = enabled[0];
    else if (e.key === 'End') next = enabled[enabled.length - 1];
    if (next === undefined) return;
    e.preventDefault();
    refs.current[next]?.focus();
    const opt = options[next];
    if (opt) onChange(opt.value);
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn(
        'scroll-x flex h-11 max-w-full flex-none gap-0.5 rounded-control border border-edge bg-surface p-0.5 max-sm:w-full',
        className,
      )}
    >
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={i === selected}
          disabled={o.disabled}
          tabIndex={i === tabStop ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => onKeyDown(e, i)}
          className={cn(
            'min-w-10 flex-auto cursor-pointer rounded-inner px-3 text-sm whitespace-nowrap transition-colors focus-visible:-outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 max-sm:min-w-0 max-sm:px-1',
            i === selected ? 'selected' : 'text-muted hover:bg-surface2 hover:text-text',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
