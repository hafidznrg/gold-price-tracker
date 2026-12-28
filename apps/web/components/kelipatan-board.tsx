'use client';

import { parseAsString, useQueryStates } from 'nuqs';
import { useCallback, useMemo } from 'react';
import { TimeSeriesChart, type TimeSeries } from '@/components/charts/time-series-chart';
import { Swatch } from '@/components/explorer-parts';
import { PageIntro } from '@/components/page-intro';
import { InfoList, InfoPopover } from '@/components/info-popover';
import { Segmented } from '@/components/segmented';
import { SourceStamp } from '@/components/source-stamp';
import { Card, CardHead, Hint, SectionHead } from '@/components/ui/card';
import { Stat } from '@/components/ui/stat';
import type { AnnualRow, LatestSpot } from '@/lib/data';
import {
  AGGREGATIONS,
  BASE_YEARS,
  buildModel,
  decodeAggregation,
  decodeBaseYear,
  DEFAULT_AGGREGATION,
  DEFAULT_BASE_YEAR,
  LM_FIRST_YEAR,
  logAxis,
  sourceLabel,
  type Aggregation,
  type ConceptId,
  type KLine,
} from '@/lib/kelipatan';
import {
  EMPTY,
  formatDate,
  formatMultiple,
  formatNumber,
  formatPct,
  formatRupiah,
} from '@/lib/format';
import { cn } from '@/lib/utils';
import { useChartHeight } from '@/components/use-chart-height';

export interface KelipatanBoardProps {
  annual: AnnualRow[];
  /** Tanggal data harian terakhir (`annual.json#until`): tahun berjalan dirata-ratakan sampai sini. */
  until: string | null;
  spot: LatestSpot | null;
  events: { date: string; label: string }[];
  /** Disisipkan antara grafik dan tabel tahunan (bagian premi Antam vs spot). */
  beforeTable?: React.ReactNode;
}

const COLS =
  'grid grid-cols-[72px_minmax(100px,.9fr)_minmax(150px,1.1fr)_minmax(100px,.9fr)_minmax(150px,1.1fr)_minmax(120px,1fr)_90px] items-center gap-x-3 card-x';

/** Seri bukan brand (D-52): `spot` solid, `spot` putus-putus, lalu `muted` solid. */
const CONCEPTS: {
  id: Exclude<ConceptId, 'lm'>;
  name: string;
  color: string;
  dashed: boolean;
}[] = [
  { id: 'idr', name: 'Emas Rp/gram', color: 'spot', dashed: false },
  { id: 'usd', name: 'Emas US$/oz', color: 'spot', dashed: true },
  { id: 'fx', name: 'USD/IDR', color: 'muted', dashed: false },
];

function cagrText(line: KLine | null): string {
  return line?.cagr === null || line?.cagr === undefined ? EMPTY : formatPct(line.cagr * 100, 1);
}

export function KelipatanBoard({ annual, until, spot, events, beforeTable }: KelipatanBoardProps) {
  const [query, setQuery] = useQueryStates(
    { b: parseAsString, a: parseAsString, lm: parseAsString },
    { history: 'replace' },
  );
  const base = decodeBaseYear(query.b);
  const agg: Aggregation = decodeAggregation(query.a);
  // Garis Antam LM tampil secara bawaan; `lm=0` menyembunyikannya.
  const showLm = query.lm !== '0';

  const setBase = useCallback(
    (y: number) => void setQuery({ b: y === DEFAULT_BASE_YEAR ? null : String(y) }),
    [setQuery],
  );
  const setAgg = useCallback(
    (a: Aggregation) => void setQuery({ a: a === DEFAULT_AGGREGATION ? null : a }),
    [setQuery],
  );
  const setLm = useCallback((on: boolean) => void setQuery({ lm: on ? null : '0' }), [setQuery]);

  const chartHeight = useChartHeight(330, 240);

  const model = useMemo(
    () => buildModel(annual, until, spot, base, agg),
    [annual, until, spot, base, agg],
  );
  const { lines } = model;
  const spotPt = model.spot;
  const lm = showLm ? lines.lm : null;

  const chart = useMemo(() => {
    const series: TimeSeries[] = [];
    if (lm) {
      series.push({
        id: 'k-lm',
        label: 'Antam LM 1 g',
        legendLabel:
          lm.baseYear === base ? 'Antam LM 1 g (opsional)' : `Antam LM 1 g (=×1 di ${lm.baseYear})`,
        color: 'antam',
        dashed: true,
        width: 2,
        points: lm.points,
      });
    }
    for (const c of [...CONCEPTS].reverse()) {
      const line = lines[c.id];
      if (!line) continue;
      const hasSpot = !!line.spot;
      series.push({
        id: `k-${c.id}`,
        label: c.name,
        color: c.color,
        dashed: c.dashed,
        width: c.id === 'idr' ? 3 : c.dashed ? 1.8 : 2.2,
        ...(hasSpot ? {} : { endLabel: formatMultiple(line.last), endDot: true }),
        points: line.points,
      });
      if (line.spot) {
        const from = line.points.at(-1)!;
        series.push({
          id: `k-${c.id}-spot`,
          label: `${c.name} · spot hari ini`,
          legendLabel: c.id === 'idr' ? 'Ke titik spot hari ini' : undefined,
          ...(c.id === 'idr' ? {} : { legend: false as const }),
          color: c.color,
          dashed: true,
          width: 2,
          endDot: true,
          endLabel: formatMultiple(line.spot[1]),
          tooltipAfter: from[0],
          points: [from, line.spot],
        });
      }
    }
    const values = series.flatMap((s) => s.points.map((p) => p[1] ?? 0));
    const axis = logAxis(values);
    const first = CONCEPTS.map((c) => lines[c.id]?.points[0]?.[0])
      .filter((x): x is string => !!x)
      .sort()[0];
    return { series, axis, first };
  }, [lines, lm, base]);

  const idr = lines.idr;
  const usd = lines.usd;
  const fx = lines.fx;
  const noData = !idr || !usd || !fx;
  const stampDate = model.spot?.date ?? (idr ? idr.points.at(-1)![0] : '');
  const baseRow = model.rows.find((r) => r.year === base);
  // Porsi kenaikan rupiah (skala log) yang berasal dari kurs: ln(×kurs) / ln(×rupiah).
  const fxShare =
    idr?.last && fx?.last && idr.last > 1.05 && fx.last > 1
      ? Math.min(100, Math.round((Math.log(fx.last) / Math.log(idr.last)) * 100))
      : null;
  const lmLastDate = useMemo(() => {
    const r = annual.findLast((a) => a.antam_lm);
    return r?.antam_lm?.end_date ?? null;
  }, [annual]);
  const tableRows = model.rows.filter((r) => r.year >= base);
  const partialYear = model.rows.find((r) => r.partial)?.year;

  return (
    <>
      <PageIntro
        title={
          noData ? (
            'Berapa kali lipat harga emas naik'
          ) : (
            <>
              Emas naik <em>{formatMultiple(idr.last)}</em> dalam rupiah sejak {base}
            </>
          )
        }
        lead={
          noData
            ? 'Data untuk tahun dasar ini belum lengkap. Pilih tahun dasar lain.'
            : `Dalam dolar ${formatMultiple(usd.last)}, dan dolar terhadap rupiah ${formatMultiple(fx.last)}. Kelipatan rupiah ≈ kelipatan dolar × kelipatan kurs${
                fxShare !== null
                  ? `: kira-kira ${fxShare}% kenaikan harga emas lokal (dalam skala log) datang dari pelemahan rupiah, sisanya dari harga emas dunia.`
                  : '.'
              }`
        }
      />
      <section className="wrap pb-6">
        <Card pad>
          <CardHead
            title={
              <>
                Kelipatan harga emas dan kurs sejak {base}{' '}
                <span className="font-normal text-muted">
                  ({agg === 'avg' ? 'rata-rata tahunan' : 'penutupan akhir tahun'})
                </span>
              </>
            }
            sub={`Nilai tahun ${base} = ×1. Sumbu Y berskala log: jarak yang sama berarti kenaikan persen yang sama.`}
            info={
              noData ? null : (
                <InfoPopover ariaLabel="Keterangan grafik" className="max-sm:static">
                  <InfoList>
                    <li>
                      {agg === 'avg'
                        ? 'Satu titik = rata-rata setahun, digambar di pertengahan tahun.'
                        : 'Satu titik = harga terakhir hingga 31 Desember.'}
                      {partialYear ? ` ${partialYear} baru sampai ${formatDate(until ?? '')}.` : ''}
                    </li>
                    {spotPt ? (
                      <li>
                        Garis putus-putus menyambung ke harga spot hari ini (
                        {formatDate(spotPt.date)}
                        ): XAU/USD {formatNumber(spotPt.usd, 2)} × kurs {formatRupiah(spotPt.fx)} ÷
                        31,1035 = {formatRupiah(spotPt.idr)}/gram.
                      </li>
                    ) : null}
                    <li>
                      Harga spot dari xaus.com hanya perkiraan: diambil dari kontrak berjangka emas
                      (COMEX), bukan harga patokan resmi (LBMA).
                    </li>
                    <li>
                      Kelipatan dibandingkan dengan {baseRow ? `nilai ${base}` : 'tahun dasar'} pada
                      cara hitung yang sama (rata-rata atau akhir tahun), jadi titik spot tidak
                      selalu searah dengan garis tahunan.
                    </li>
                    {showLm ? (
                      <li>
                        Antam LM 1 g (harga jual, bukan spot) mulai {LM_FIRST_YEAR},{' '}
                        {lm && lm.baseYear !== base
                          ? `dihitung dari tahun pertamanya (${lm.baseYear} = ×1) karena belum ada data pada ${base}, jadi tidak sejajar dengan garis lain`
                          : `dihitung dari tahun dasar yang sama (${base} = ×1)`}
                        . Jaraknya ke garis emas Rp/gram mencerminkan premi Antam.
                      </li>
                    ) : null}
                  </InfoList>
                </InfoPopover>
              )
            }
          />

          <div className="my-6 flex flex-wrap items-end gap-x-6 gap-y-4">
            <div className="flex max-w-full min-w-0 flex-col gap-1 max-sm:w-full">
              <span className="text-xs font-semibold">Tahun dasar</span>
              <Segmented
                label="Tahun dasar"
                options={BASE_YEARS.map((y) => ({ value: String(y), label: String(y) }))}
                value={String(base)}
                onChange={(v) => setBase(Number(v))}
              />
            </div>
            <div className="flex max-w-full min-w-0 flex-col gap-1 max-sm:w-full">
              <span className="text-xs font-semibold">Nilai tiap tahun</span>
              <Segmented
                label="Agregasi tahunan"
                options={AGGREGATIONS}
                value={agg}
                onChange={setAgg}
              />
            </div>
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={showLm}
                onChange={(e) => setLm(e.target.checked)}
                className="checkbox"
              />
              Garis Antam LM (sejak {LM_FIRST_YEAR})
            </label>
          </div>

          {noData ? null : (
            <div
              role="group"
              aria-label="Ringkasan kelipatan"
              className="mb-6 overflow-hidden rounded-control border border-line"
            >
              <div className="cells grid-cols-1 sm:grid-cols-3">
                {CONCEPTS.map((c) => (
                  <Stat
                    key={c.id}
                    marker={<Swatch color={c.color} dashed={c.dashed} />}
                    label={c.name}
                    value={formatMultiple(lines[c.id]?.last)}
                    sub={`${cagrText(lines[c.id] ?? null)} per tahun (CAGR)`}
                  />
                ))}
              </div>
            </div>
          )}
          {noData ? (
            <Hint>Tidak ada data lengkap untuk tahun dasar {base}.</Hint>
          ) : (
            <TimeSeriesChart
              series={chart.series}
              valueFormat="multiple"
              yLog
              yMin={chart.axis.min}
              yMax={chart.axis.max}
              yTicks={chart.axis.ticks}
              baseline={1}
              events={events}
              gridRight={64}
              height={chartHeight}
              ariaLabel={`Kelipatan harga emas dalam rupiah dan dolar serta kurs USD/IDR sejak ${base}, skala logaritmik`}
            />
          )}
          {!noData && showLm && lmLastDate ? (
            <SourceStamp source="logammulia" date={lmLastDate} className="mt-4">
              Antam LM 1 g, harga jual
            </SourceStamp>
          ) : null}
        </Card>
      </section>

      {beforeTable}

      <section className="wrap pt-6">
        <SectionHead
          title="Angka di balik garis"
          info={
            <InfoPopover ariaLabel="Keterangan tabel" className="max-sm:static">
              <InfoList>
                <li>
                  Nilai tiap tahun dihitung dari harga harian bila datanya ada di sedikitnya 80%
                  hari kerja. Jika kurang, dari rata-rata bulanan; jika tidak ada juga, dari angka
                  tahunan.
                </li>
                {agg === 'end' ? (
                  <li>
                    Penutupan akhir tahun = harga terakhir sampai 31 Desember. Tahun yang hanya
                    punya data bulanan memakai rata-rata Desember; tahun yang hanya punya angka
                    tahunan tidak punya nilai penutupan.
                  </li>
                ) : null}
                {partialYear ? (
                  <li>
                    {partialYear}* = sampai {formatDate(until ?? '')}.
                  </li>
                ) : null}
                <li>Baris berwarna = tahun dasar (×1).</li>
              </InfoList>
            </InfoPopover>
          }
        />
        <Card className="overflow-hidden">
          <div
            className="max-h-[560px] overflow-auto"
            tabIndex={0}
            role="region"
            aria-label={`Tabel ${agg === 'avg' ? 'rata-rata tahunan' : 'penutupan akhir tahun'}`}
          >
            <div
              role="table"
              aria-label={agg === 'avg' ? 'Rata-rata tahunan' : 'Penutupan akhir tahun'}
              className="min-w-[900px]"
            >
              <div
                role="row"
                className={cn(
                  COLS,
                  'sticky top-0 z-10 border-b border-line bg-surface py-3 text-xs font-semibold text-muted',
                )}
              >
                <span role="columnheader">Tahun</span>
                <span role="columnheader">US$/oz</span>
                <span role="columnheader">Sumber emas</span>
                <span role="columnheader">USD/IDR</span>
                <span role="columnheader">Sumber kurs</span>
                <span role="columnheader">Rp/gram</span>
                <span role="columnheader">Kelipatan</span>
              </div>
              {tableRows.map((r) => (
                <div
                  key={r.year}
                  role="row"
                  className={cn(
                    COLS,
                    'border-b border-line py-3 text-sm last:border-b-0',
                    r.year === base && 'bg-goldsoft',
                  )}
                >
                  <span role="cell" className="font-semibold">
                    {r.year}
                    {r.partial ? '*' : ''}
                  </span>
                  <span role="cell">{r.usd === null ? EMPTY : `US$${formatNumber(r.usd, 2)}`}</span>
                  <span role="cell" className="text-xs text-muted">
                    {sourceLabel(r.usdSrc, agg)}
                  </span>
                  <span role="cell">{r.fx === null ? EMPTY : formatRupiah(r.fx)}</span>
                  <span role="cell" className="text-xs text-muted">
                    {sourceLabel(r.fxSrc, agg)}
                  </span>
                  <span role="cell">{r.idr === null ? EMPTY : formatRupiah(r.idr)}</span>
                  <span role="cell" className="font-semibold text-gold-strong">
                    {r.idr === null || !baseRow?.idr ? EMPTY : formatMultiple(r.idr / baseRow.idr)}
                  </span>
                </div>
              ))}
              {spotPt && baseRow?.idr ? (
                <div role="row" className={cn(COLS, 'bg-surface2 py-3 text-sm')}>
                  <span role="cell" className="font-semibold">
                    Spot
                  </span>
                  <span role="cell">US${formatNumber(spotPt.usd, 2)}</span>
                  <span role="cell" className="text-xs text-muted">
                    xaus · indikatif, {formatDate(spotPt.date)}
                  </span>
                  <span role="cell">{formatRupiah(spotPt.fx)}</span>
                  <span role="cell" className="text-xs text-muted">
                    JISDOR · harian
                  </span>
                  <span role="cell">{formatRupiah(spotPt.idr)}</span>
                  <span role="cell" className="font-semibold text-gold-strong">
                    {formatMultiple(spotPt.idr / baseRow.idr)}
                  </span>
                </div>
              ) : null}
            </div>
          </div>
          {stampDate ? (
            <div className="card-x border-t border-line py-4">
              <InfoPopover label="Sumber" ariaLabel="Sumber data" side="top">
                <InfoList>
                  <li>
                    Emas dunia: xaus.com (harian sejak 2021), World Bank Pink Sheet (bulanan
                    sebelumnya).
                  </li>
                  <li>
                    Kurs: Bank Indonesia JISDOR, ECB via Frankfurter, World Bank WDI (1996–1998,
                    nilai tahunan).
                  </li>
                  <li>Rp/gram = US$/oz × kurs ÷ 31,1035 (1 troy ounce = 31,1035 gram).</li>
                </InfoList>
              </InfoPopover>
            </div>
          ) : null}
        </Card>
      </section>
    </>
  );
}
