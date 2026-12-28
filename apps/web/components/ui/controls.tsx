'use client';

import { useId, type ComponentProps, type ReactNode } from 'react';
import { COLOR_CLASSES, type ColorToken } from '@/lib/data';
import { cn } from '@/lib/utils';

/** Label + isian. Jarak label ke isian selalu 4 px, label 12 px. */
export function Field({
  label,
  hint,
  htmlFor,
  aside,
  children,
}: {
  label: ReactNode;
  /** Penjelas pendek di samping label. */
  hint?: ReactNode;
  htmlFor: string;
  /** Aksi kecil di ujung kanan baris label. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
        <label htmlFor={htmlFor} className="font-semibold">
          {label}
          {hint ? <span className="font-normal text-muted"> {hint}</span> : null}
        </label>
        {aside}
      </div>
      {children}
    </div>
  );
}

/** Pil yang bisa dipilih. Terpilih = emas. */
export function Chip({ on, className, ...props }: ComponentProps<'button'> & { on?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={cn(
        'inline-flex min-h-10 flex-none cursor-pointer items-center gap-2 rounded-full border px-4 text-sm whitespace-nowrap transition-colors',
        on
          ? 'selected border-gold'
          : 'border-edge bg-surface text-text hover:border-text hover:bg-surface2',
        className,
      )}
      {...props}
    />
  );
}

/** Gambar sakelar saja (tanpa perilaku); `on` lewat kelas agar bisa mengikuti varian `dark:`. */
export function SwitchTrack({ on, className }: { on?: boolean; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'group/track relative block h-6 w-11 flex-none rounded-full transition-colors',
        on ? 'bg-gold' : 'bg-edge',
        className,
      )}
    >
      <span
        className={cn(
          'absolute top-0.5 left-0.5 size-5 rounded-full bg-surface transition-transform',
          on && 'translate-x-5',
        )}
      />
    </span>
  );
}

/** Pengaturan hidup/mati: seluruh baris bisa ditekan. */
export function Switch({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={`${id}-l`}
      aria-describedby={`${id}-d`}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-4 text-left disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="min-w-0">
        <span id={`${id}-l`} className="block text-sm">
          {label}
        </span>
        <span id={`${id}-d`} className="block text-xs text-muted">
          {hint}
        </span>
      </span>
      <SwitchTrack on={checked} />
    </button>
  );
}

/** Tanda warna brand 8 px di depan nama. */
export function BrandDot({ color }: { color: ColorToken }) {
  return (
    <span
      aria-hidden="true"
      className={cn('size-2 flex-none rounded-full', COLOR_CLASSES[color].bg)}
    />
  );
}
