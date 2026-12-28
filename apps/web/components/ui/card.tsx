import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** Kartu. `pad` = padding kartu baku; tanpa `pad` untuk isi selebar kartu (tabel, sel bergaris). */
export function Card({
  pad = false,
  className,
  ...props
}: ComponentProps<'div'> & { pad?: boolean }) {
  return <div className={cn('card', pad && 'card-x card-y', className)} {...props} />;
}

/** Kepala kartu: judul Inter + keterangan di kiri, kontrol di kanan (HP: turun ke bawah). */
export function CardHead({
  title,
  sub,
  info,
  children,
  className,
  titleId,
}: {
  title: ReactNode;
  sub?: ReactNode;
  /** Tombol ⓘ di samping judul. */
  info?: ReactNode;
  /** Kontrol di sisi kanan. */
  children?: ReactNode;
  className?: string;
  titleId?: string;
}) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-x-6 gap-y-3', className)}>
      <div className="relative max-w-full min-w-0">
        <div className="flex items-center gap-2">
          <h2 id={titleId} className="m-0 text-lg font-semibold">
            {title}
          </h2>
          {info}
        </div>
        {sub ? <p className="m-0 mt-1 text-sm text-muted">{sub}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** Judul seksi di atas latar halaman (serif), di luar kartu. */
export function SectionHead({
  title,
  sub,
  info,
  children,
  id,
}: {
  title: ReactNode;
  sub?: ReactNode;
  info?: ReactNode;
  children?: ReactNode;
  id?: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="relative max-w-full min-w-0">
        <div className="flex items-center gap-2">
          <h2 id={id} className="serif m-0 text-2xl max-sm:text-xl">
            {title}
          </h2>
          {info}
        </div>
        {sub ? <p className="m-0 mt-1 text-sm text-muted">{sub}</p> : null}
      </div>
      {children}
    </div>
  );
}

/** Pesan pengganti isi: memuat, kosong, atau gagal. */
export function Hint({ children }: { children: ReactNode }) {
  return <p className="m-0 py-12 text-center text-sm text-muted">{children}</p>;
}
