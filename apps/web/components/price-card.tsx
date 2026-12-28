import Link from 'next/link';
import { InfoPopover } from '@/components/info-popover';
import { SourceStamp } from '@/components/source-stamp';
import { BrandDot } from '@/components/ui/controls';
import { EMPTY, changeDirection, formatChangeRupiah, formatPct, formatRupiah } from '@/lib/format';
import { CARD_BRAND_ID } from '@/lib/momen';
import type { CardModel } from '@/lib/today';
import { cn } from '@/lib/utils';

const TEXT_DIR = { up: 'text-up', down: 'text-down', flat: 'text-muted' } as const;

/** Kartu harga ringkas di hero; seluruh kartu menuju riwayat, ⓘ memuat catatan dan sumber. */
export function PriceCard({ c }: { c: CardModel }) {
  const hasBuy = c.buyback !== null && c.sell !== null;
  return (
    <article
      aria-label={c.title}
      className="card card-x card-y relative flex flex-1 flex-col gap-4 transition-colors hover:border-edge"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BrandDot color={c.color} />
            <h2 className="m-0 truncate text-base font-semibold">{c.title}</h2>
          </div>
          <p className="m-0 truncate text-xs text-muted">{c.unit}</p>
        </div>
        {/* Tautan kosong menutupi seluruh kartu (D-76); tombol ⓘ di atasnya (z-[1]). Di luar <h2>
            agar nama heading tidak berubah. */}
        <Link
          href={`/explorer?b=${CARD_BRAND_ID[c.id] ?? c.id}&v=both`}
          aria-label={`${c.title} — lihat riwayat harga`}
          className="absolute inset-0 rounded-card"
        />
        <InfoPopover
          ariaLabel={`Keterangan ${c.title}`}
          align="right"
          lazy
          className="z-[1] mt-1 flex-none"
        >
          <span>{c.note}</span>
          <SourceStamp source={c.source} date={c.date} at={c.at} bare />
        </InfoPopover>
      </div>
      <div>
        <div className="figure text-2xl">{formatRupiah(c.sell)}</div>
        <div className="mt-1 text-sm text-muted">
          {c.carryOver ? (
            `Belum ada harga baru${c.carrySince ? ` · berlaku sejak ${c.carrySince}` : ''}`
          ) : c.change ? (
            <>
              <span
                className={cn(
                  'font-semibold whitespace-nowrap',
                  TEXT_DIR[changeDirection(c.change.abs)],
                )}
              >
                {formatChangeRupiah(c.change.abs)} ({formatPct(c.change.pct)})
              </span>{' '}
              <span className="whitespace-nowrap">{c.changeLabel}</span>
            </>
          ) : c.changeLabel ? (
            EMPTY
          ) : (
            'Belum ada pembanding kemarin'
          )}
        </div>
        {[c.staleLabel, c.extra].filter(Boolean).map((t) => (
          <div key={t} className="mt-1 text-xs text-muted">
            {t}
          </div>
        ))}
      </div>
      {/* mt-auto: bagian bawah menempel ke dasar kartu sehingga sejajar antarkartu. */}
      <div className="mt-auto flex flex-col gap-2 border-t border-line pt-4 text-sm">
        <div className="flex justify-between gap-3">
          <span className="text-muted">Buyback</span>
          <span className={hasBuy ? 'font-semibold' : 'text-muted'}>
            {hasBuy ? formatRupiah(c.buyback) : 'tidak ditampilkan'}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span className="text-muted">Spread</span>
          <span className={cn('whitespace-nowrap', hasBuy ? 'font-semibold' : 'text-muted')}>
            {hasBuy ? `${formatRupiah(c.spread)} · ${formatPct(c.spreadPct, 2, false)}` : EMPTY}
          </span>
        </div>
      </div>
    </article>
  );
}
