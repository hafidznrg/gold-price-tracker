import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { Momen } from '@/lib/momen';

/**
 * Blok "Momen hari ini" (D-76): kalimat deskriptif hasil hitung saat build, tiap kalimat tautan
 * ke Riwayat harga. Kosong → tak tampil.
 */
export function HomeMomen({ items }: { items: readonly Momen[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="momen-title" data-testid="home-momen" className="card card-x py-4">
      <h2 id="momen-title" className="m-0 text-base font-semibold">
        Momen hari ini
      </h2>
      <ul className="m-0 flex list-none flex-col p-0">
        {items.slice(0, 3).map((m) => (
          <li key={m.href}>
            <Link
              href={m.href}
              className="group inline-flex min-h-11 items-center gap-2 py-2 text-base font-semibold no-underline"
            >
              {m.text}
              <ArrowRight
                aria-hidden="true"
                className="transition-transform group-hover:translate-x-0.5"
              />
            </Link>
          </li>
        ))}
      </ul>
      <p className="m-0 text-xs text-muted">
        Ringkasan otomatis dari data, bukan rekomendasi investasi.
      </p>
    </section>
  );
}
