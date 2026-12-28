import { ChevronDown } from 'lucide-react';
import { colorVar, SOURCE_LABELS, type PriceField } from '@/lib/data';
import {
  optionBrandName,
  type Aggregation,
  type ExplorerOption,
  type ValueMode,
} from '@/lib/explorer';
import { formatDate, formatWeight } from '@/lib/format';
import { cn } from '@/lib/utils';

// Potongan kecil yang dipakai bersama papan Riwayat harga, baris kontrol, dan pop-up Lanjutan.

export const PRICE_LABEL: Record<PriceField, string> = { sell: 'Jual', buyback: 'Buyback' };
export const DIR_CLASS = { up: 'text-up', down: 'text-down', flat: 'text-muted' } as const;

export const MODE_OPTIONS: { value: ValueMode; label: string }[] = [
  { value: 'nominal', label: 'Per keping' },
  { value: 'gram', label: 'Per gram' },
  { value: 'index', label: 'Indeks' },
  { value: 'pct', label: '% ubah' },
];
export const AGG_OPTIONS: { value: Aggregation; label: string }[] = [
  { value: 'd', label: 'Harian' },
  { value: 'w', label: 'Mingguan' },
  { value: 'm', label: 'Bulanan' },
];
export const AGG_NOUN: Record<Aggregation, string> = {
  d: 'harian',
  w: 'mingguan',
  m: 'bulanan',
};
export const VALUE_FORMAT = {
  nominal: 'rupiah',
  gram: 'rupiah',
  index: 'number',
  pct: 'percent',
} as const;

export function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

/** Elemen pertama untuk tiap kunci, urutan asli dipertahankan. */
export function uniqBy<T>(xs: T[], key: (x: T) => string): T[] {
  const seen = new Map<string, T>();
  for (const x of xs) if (!seen.has(key(x))) seen.set(key(x), x);
  return [...seen.values()];
}

export function seriesParts(o: ExplorerOption, price: PriceField): { title: string; meta: string } {
  return {
    title: [optionBrandName(o), SOURCE_LABELS[o.source]].join(' · '),
    meta: [o.kind === 'fisik' ? formatWeight(o.w) : null, PRICE_LABEL[price]]
      .filter(Boolean)
      .join(' · '),
  };
}

export function seriesLabel(o: ExplorerOption, price: PriceField): string {
  const { title, meta } = seriesParts(o, price);
  return meta ? `${title} · ${meta}` : title;
}

/** Judul ringkas di daftar seri: brand + gramasi (sumber dan jenis harga ditampilkan terpisah). */
export function seriesTitle(o: ExplorerOption): string {
  return [optionBrandName(o), o.kind === 'fisik' ? formatWeight(o.w) : null]
    .filter(Boolean)
    .join(' · ');
}

export function seriesMeta(o: ExplorerOption, price: PriceField, perGram = false): string {
  const first = o.first[price];
  return [
    o.kind === 'fisik' && !perGram ? 'per keping' : 'per gram',
    o.source === 'logammulia' && price === 'sell' ? 'harga dasar' : null,
    price === 'buyback' && o.buybackFromGram ? 'buyback 1 g × berat' : null,
    o.variant === 'non_pegadaian' ? 'keping dibeli di luar Pegadaian' : null,
    o.source === 'hrtagold' && price === 'sell' ? 'sudah termasuk pajak' : null,
    first ? `sejak ${formatDate(first)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export function Swatch({ color, dashed }: { color: string; dashed: boolean }) {
  return (
    <svg width="20" height="8" viewBox="0 0 20 8" aria-hidden="true" className="flex-none">
      <path
        d="M1 4 H19"
        fill="none"
        stroke={colorVar(color as never)}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray={dashed ? '5 4' : undefined}
      />
    </svg>
  );
}

/** Panah buka/tutup; berputar saat terbuka. */
export function Chevron({ open, className }: { open?: boolean; className?: string }) {
  return (
    <ChevronDown
      aria-hidden="true"
      className={cn('text-muted transition-transform', open && 'rotate-180', className)}
    />
  );
}
