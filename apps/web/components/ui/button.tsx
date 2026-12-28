import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';

/**
 * Tombol = melakukan sesuatu. `primary` (hitam) paling banyak satu per tampilan; `outline` untuk
 * sisanya; `ghost` hanya untuk tombol ikon. Tinggi 44 px. Pilihan (aktif/tidak) bukan tombol:
 * pakai `Segmented`, `Chip`, atau kotak centang, yang terpilihnya emas.
 */
const buttonVariants = cva(
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control text-sm font-semibold whitespace-nowrap no-underline transition-colors disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-btn px-4 text-btntext hover:text-btntext hover:opacity-90',
        outline:
          'border border-edge bg-surface px-4 text-text hover:border-text hover:bg-surface2 hover:text-text',
        ghost: 'text-muted hover:bg-surface2 hover:text-text',
      },
      icon: { true: 'size-11 flex-none px-0', false: '' },
    },
    defaultVariants: { variant: 'primary', icon: false },
  },
);

export function Button({
  className,
  variant,
  icon,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      {...(asChild ? {} : { type: 'button' as const })}
      className={cn(buttonVariants({ variant, icon }), className)}
      {...props}
    />
  );
}

/** Aksi kecil di dalam teks atau di samping label; selalu bergaris bawah agar terlihat bisa ditekan. */
export function TextButton({ className, ...props }: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn(
        'cursor-pointer font-semibold text-gold underline underline-offset-2 hover:text-text disabled:cursor-not-allowed disabled:text-faint disabled:no-underline',
        className,
      )}
      {...props}
    />
  );
}

export { buttonVariants };
