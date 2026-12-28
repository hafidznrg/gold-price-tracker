'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ActionLink } from '@/components/action-link';
import { InfoList, InfoPopover } from '@/components/info-popover';
import { Segmented } from '@/components/segmented';
import { TextButton } from '@/components/ui/button';
import { Card, SectionHead } from '@/components/ui/card';
import { BrandDot } from '@/components/ui/controls';
import type { TodayCells } from '@/lib/bandingkan';
import {
  BEST_LABEL,
  MATRIX_COLS,
  MATRIX_HINT,
  buildMatrix,
  type MatrixMode,
  type MatrixUnit,
} from '@/lib/home-matrix';
import { EMPTY, formatPct, formatRupiah, formatWeight } from '@/lib/format';
import { cn } from '@/lib/utils';

const MODES: { value: MatrixMode; label: string }[] = [
  { value: 'jual', label: 'Harga jual' },
  { value: 'buyback', label: 'Buyback' },
  { value: 'spread', label: 'Spread' },
];
const UNITS: { value: MatrixUnit; label: string }[] = [
  { value: 'keping', label: 'Per keping' },
  { value: 'gram', label: 'Per gram' },
];

const GRID =
  'grid grid-cols-[96px_repeat(6,minmax(0,1fr))] items-center gap-x-2 card-x border-t border-line';
/** Kolom gramasi menempel di kiri saat tabel digeser di HP (D-54); latar menutup padding baris. */
const STICKY =
  'sticky left-0 z-[1] -ml-6 flex items-center self-stretch bg-surface pl-6 text-sm font-semibold max-sm:-ml-4 max-sm:pl-4';

export function HomeMatrix({ cells, compareHref }: { cells: TodayCells; compareHref: string }) {
  const [mode, setMode] = useState<MatrixMode>('jual');
  const [unit, setUnit] = useState<MatrixUnit>('keping');
  const rows = useMemo(() => buildMatrix(cells, mode, unit), [cells, mode, unit]);
  // Tanda "masih bisa digeser": bayangan pudar di tepi kanan selama ada kolom tersembunyi.
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [moreRight, setMoreRight] = useState(false);
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () => setMoreRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, []);

  return (
    <section className="wrap pt-12">
      <SectionHead title="Bandingkan per gramasi" sub={MATRIX_HINT[mode]}>
        <div className="flex flex-wrap gap-2 max-sm:w-full">
          <Segmented
            label="Nilai yang dibandingkan"
            options={MODES}
            value={mode}
            onChange={setMode}
          />
          <Segmented label="Satuan" options={UNITS} value={unit} onChange={setUnit} />
        </div>
      </SectionHead>
      <Card className="overflow-hidden">
        {/* `relative`: jadikan blok penampung elemen absolut (mis. sr-only "termurah") agar ikut
            terpotong di dalam scroller, bukan melebarkan halaman dan navbar bawah di HP. */}
        <div className="relative">
          <div
            ref={scrollerRef}
            className="relative overflow-x-auto"
            // Bisa digeser di HP: perlu bisa difokus agar tabel terjangkau keyboard (WCAG 2.1.1).
            tabIndex={0}
            role="region"
            aria-label="Tabel per gramasi, geser ke samping untuk kolom lain"
          >
            <div
              role="table"
              aria-label="Perbandingan harga per gramasi"
              className="min-w-[1020px]"
            >
              <div role="row" className={cn(GRID, 'border-t-0 py-3')}>
                <span role="columnheader" className={STICKY}>
                  Gramasi
                </span>
                {MATRIX_COLS.map((d) => (
                  <span
                    key={d.id}
                    role="columnheader"
                    className="flex min-w-0 items-start gap-2 px-2 text-sm font-semibold"
                  >
                    <span className="flex h-5 items-center">
                      <BrandDot color={d.color} />
                    </span>
                    <span>
                      {d.brandName}{' '}
                      <span className="block text-xs font-normal text-muted">{d.sourceName}</span>
                    </span>
                  </span>
                ))}
              </div>
              {rows.map((r) => (
                <div key={r.w} role="row" data-testid="matrix-row" className={cn(GRID, 'py-1')}>
                  <span role="rowheader" className={STICKY}>
                    {formatWeight(r.w)}
                  </span>
                  {r.cells.map((x, i) => (
                    <span
                      key={MATRIX_COLS[i]?.id}
                      role="cell"
                      className={cn(
                        'min-w-0 rounded-inner px-2 py-2 text-sm whitespace-nowrap',
                        x.value === null && 'text-faint',
                        x.best && 'bg-goldsoft font-semibold',
                      )}
                    >
                      {x.value === null
                        ? EMPTY
                        : mode === 'spread'
                          ? formatPct(x.value, 2, false)
                          : formatRupiah(x.value)}
                      {x.best ? (
                        <span data-testid="matrix-best" className="sr-only">
                          {BEST_LABEL[mode]}
                        </span>
                      ) : null}
                    </span>
                  ))}
                </div>
              ))}
              {rows.length === 0 ? (
                <div role="row" className="card-x border-t border-line py-6 text-sm text-muted">
                  <span role="cell">Belum ada data.</span>
                </div>
              ) : null}
            </div>
          </div>
          <div
            aria-hidden="true"
            data-testid="matrix-more"
            className={cn(
              'pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-surface to-transparent transition-opacity',
              moreRight ? 'opacity-100' : 'opacity-0',
            )}
          />
        </div>
        <div className="card-x flex flex-col gap-3 border-t border-line py-4 text-sm text-muted sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          {rows.length > 0 ? (
            <div data-testid="matrix-legend" className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-0.5 h-4 w-6 flex-none rounded-mark border border-goldline bg-goldsoft"
              />
              <span>
                <b className="font-semibold text-gold-strong">{BEST_LABEL[mode]}</b> di tiap
                gramasi.{' '}
                {mode === 'jual' ? (
                  <span data-testid="matrix-cost-hint">
                    Termurah dibeli belum tentu termurah bolak-balik, lihat{' '}
                    <TextButton onClick={() => setMode('spread')}>tab Spread</TextButton>.
                  </span>
                ) : null}
              </span>
            </div>
          ) : null}
          <div className="flex flex-none items-center gap-6">
            <InfoPopover label="Catatan" ariaLabel="Catatan tabel" side="top">
              <InfoList>
                <li>{EMPTY} berarti sumber tidak menampilkan harga tersebut.</li>
                <li>
                  Buyback Logam Mulia satu harga per gram untuk semua ukuran keping: buyback selain
                  1&nbsp;g = buyback 1&nbsp;g × berat.
                </li>
                <li>
                  Pegadaian tidak menampilkan harga buyback untuk emas batangan; Galeri24
                  menampilkan buyback semua gramasi. EMASKU (hrtagold.id) mencatat buyback per
                  keping untuk tiap gramasi; harganya sudah termasuk pajak.
                </li>
              </InfoList>
            </InfoPopover>
            <ActionLink href={compareHref}>Bandingkan riwayatnya</ActionLink>
          </div>
        </div>
      </Card>
    </section>
  );
}
