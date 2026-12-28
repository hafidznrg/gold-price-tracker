'use client';

import { useMemo, useState } from 'react';
import { TimeSeriesChart, type TimeSeries } from '@/components/charts/time-series-chart';
import { ActionLink } from '@/components/action-link';
import { Segmented } from '@/components/segmented';
import { Card, Hint, SectionHead } from '@/components/ui/card';
import { BrandDot } from '@/components/ui/controls';
import { useSeriesFiles } from '@/components/use-series-files';
import { compareLine, findOption } from '@/lib/bandingkan';
import { expectedFor, type DataCalendar } from '@/lib/calendar';
import { mergeGaps, type ExplorerOption } from '@/lib/explorer';
import { EMPTY, formatPct, formatRupiah } from '@/lib/format';
import {
  TREND_DEFS,
  TREND_PERIODS,
  trendFrom,
  trendStats,
  type TrendPeriod,
} from '@/lib/home-matrix';
import { cn } from '@/lib/utils';

const PERIODS = TREND_PERIODS.map((p) => ({ value: p.value, label: p.label }));

export interface HomeTrendProps {
  /** Opsi katalog untuk keenam series (1 g dan Tabungan Emas). */
  options: ExplorerOption[];
  asOf: string;
  calendar: DataCalendar;
}

export function HomeTrend({ options, asOf, calendar }: HomeTrendProps) {
  const [period, setPeriod] = useState<TrendPeriod>('30');
  const days = TREND_PERIODS.find((p) => p.value === period)?.days ?? 30;
  const from = trendFrom(asOf, days);

  const active = useMemo(
    () =>
      TREND_DEFS.flatMap((d) =>
        findOption(d, 1, options) ? [{ d, o: findOption(d, 1, options)! }] : [],
      ),
    [options],
  );
  const needed = useMemo(() => [...new Set(active.map((a) => a.o.file))], [active]);
  const { files, loading, error } = useSeriesFiles(needed);

  const lines = useMemo(
    () =>
      loading
        ? null
        : active.map(({ d, o }) => {
            const f = files[o.file];
            return {
              d,
              line: f
                ? compareLine(o, f, 'gram', from, asOf, expectedFor(calendar, [d.source]))
                : null,
            };
          }),
    [active, files, loading, from, asOf, calendar],
  );

  const series: TimeSeries[] = useMemo(
    () =>
      (lines ?? []).flatMap(({ d, line }) =>
        line && line.first
          ? [{ id: d.id, label: d.brandName, color: d.color, width: 2.2, points: line.points }]
          : [],
      ),
    [lines],
  );
  // Beranda menyorot kondisi terkini: celah tetap digambar jujur, tapi sebagai arsir netral tanpa
  // label (gapStyle="subtle"); penjelasannya cukup di keterangan bawah grafik dan tooltip "—".
  const gaps = useMemo(() => mergeGaps((lines ?? []).map((l) => l.line?.gaps ?? [])), [lines]);

  return (
    <section className="wrap pt-12">
      <SectionHead title="Tren harga jual 1 gram" sub="Tabungan Emas dihitung per gram.">
        <Segmented label="Periode" options={PERIODS} value={period} onChange={setPeriod} />
      </SectionHead>
      <Card className="overflow-hidden">
        <div className="card-x card-y">
          {error ? (
            <Hint>Data gagal dimuat. Muat ulang halaman.</Hint>
          ) : loading || !lines ? (
            <Hint>Memuat data…</Hint>
          ) : series.length === 0 ? (
            <Hint>Tidak ada data pada periode ini.</Hint>
          ) : (
            <>
              <TimeSeriesChart
                series={series}
                valueFormat="rupiah"
                gaps={gaps}
                gapStyle="subtle"
                height={280}
                legend={false}
                ariaLabel={`Grafik harga jual 1 gram, ${days} hari terakhir, untuk Antam, UBS, Galeri24, Lotus Archi, EMASKU, dan Tabungan Emas`}
              />
              {gaps.length > 0 && (
                <p data-testid="trend-gap-note" className="m-0 mt-2 text-xs text-muted">
                  Area berarsir = hari tanpa data dari sumber.
                </p>
              )}
            </>
          )}
        </div>

        <div className="cells grid-cols-1 border-t border-line sm:grid-cols-3">
          {TREND_DEFS.map((d) => {
            const line = lines?.find((l) => l.d.id === d.id)?.line;
            const s = line ? trendStats(line.points) : null;
            const chg = s?.changePct ?? null;
            return (
              <div key={d.id} data-testid="trend-stat" className="flex flex-col gap-2 p-4 md:px-6">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <BrandDot color={d.color} />
                  <span title={d.brandName} className="min-w-0 truncate">
                    {d.brandName}
                  </span>
                  <span
                    className={cn(
                      'ml-auto flex-none whitespace-nowrap',
                      chg === null ? 'text-muted' : chg >= 0 ? 'text-up' : 'text-down',
                    )}
                  >
                    {chg === null ? EMPTY : formatPct(chg, 1)}
                  </span>
                </span>
                <div className="flex flex-col gap-1 text-xs">
                  {[
                    ['Tertinggi', s?.hi],
                    ['Terendah', s?.lo],
                    ['Rata-rata', s?.avg],
                  ].map(([label, v]) => (
                    <span key={label as string} className="flex justify-between gap-2">
                      <span className="text-muted">{label}</span>
                      <span>{typeof v === 'number' ? formatRupiah(v) : EMPTY}</span>
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className="card-x flex justify-end border-t border-line py-4">
          <ActionLink href="/explorer?r=Semua">Buka riwayat lengkap sejak 2010</ActionLink>
        </div>
      </Card>
    </section>
  );
}
