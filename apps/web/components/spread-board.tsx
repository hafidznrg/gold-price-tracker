'use client';

import { ArrowRight, Check } from 'lucide-react';
import { parseAsString, useQueryStates } from 'nuqs';
import { useEffect, useMemo, useState } from 'react';
import { BarChart, type BarItem } from '@/components/charts/bar-chart';
import { SpreadBandChart } from '@/components/charts/spread-band-chart';
import { TimeSeriesChart, type TimeSeries } from '@/components/charts/time-series-chart';
import { RangeDates, RangePresets, type RangeValue } from '@/components/range-control';
import { InfoPopover } from '@/components/info-popover';
import { SourceStamp } from '@/components/source-stamp';
import { useSeriesFiles } from '@/components/use-series-files';
import { TextButton } from '@/components/ui/button';
import { Card, CardHead, Hint } from '@/components/ui/card';
import { BrandDot, Chip, Field } from '@/components/ui/controls';
import { Stat } from '@/components/ui/stat';
import { COLOR_CLASSES } from '@/lib/data';
import { EMPTY, formatDate, formatNumber, formatPct, formatRupiah } from '@/lib/format';
import { DEFAULT_RANGE, decodeRange, encodeRange } from '@/lib/explorer';
import { rangeToDates, rangeWords } from '@/lib/range';
import {
  findGaps,
  pairDays,
  pairProblem,
  sliceDays,
  spreadStats,
  type BarSourceDef,
  type CompareItem,
  type SpreadDay,
  type SpreadOption,
  POPULAR_PAIRS,
  barIdForBuyback,
  buybackChoices,
  resolveBuyback,
  spreadSignal,
  weightBarItems,
} from '@/lib/spread';
import { cn } from '@/lib/utils';
import { expectedFor, labelGaps, type DataCalendar } from '@/lib/calendar';
import { useChartHeight } from '@/components/use-chart-height';
import type { ChartRange } from '@/components/charts/time-series-option';

export type BarSource = BarSourceDef;

export interface SpreadBoardProps {
  sellOptions: SpreadOption[];
  buybackOptions: SpreadOption[];
  compare: CompareItem[];
  bars: BarSource[];
  /** Tanggal data terbaru (patokan rentang). */
  asOf: string;
  /** Kalender terbit sumber, agar akhir pekan/libur tidak dianggap celah. */
  calendar: DataCalendar;
}

const DEFAULT_ID = 'lm-antam';
/** Penanda KPI = legenda grafik spread: garis putus-putus (rata-rata), titik emas (tersempit), titik merah (hari ini). */
function Marker({ kind }: { kind: 'dash' | 'min' | 'today' }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex-none',
        kind === 'dash'
          ? 'w-4 border-t-2 border-dashed border-gold'
          : cn('size-2 rounded-full', kind === 'min' ? 'bg-gold' : 'bg-down'),
      )}
    />
  );
}

export function SpreadBoard({
  sellOptions,
  buybackOptions,
  compare,
  bars,
  asOf,
  calendar,
}: SpreadBoardProps) {
  const [query, setQuery] = useQueryStates(
    { beli: parseAsString, jual: parseAsString, r: parseAsString },
    { history: 'replace' },
  );
  // Id tak dikenal jatuh ke bawaan; bawaan tidak ditulis ke URL.
  const sellId = sellOptions.some((o) => o.id === query.beli) ? (query.beli as string) : DEFAULT_ID;
  const buyId = query.jual ?? DEFAULT_ID;
  const range = useMemo(() => decodeRange(query.r), [query.r]);
  const setRange = (r: RangeValue) => {
    const code = encodeRange(r);
    void setQuery({ r: code === encodeRange(DEFAULT_RANGE) ? null : code });
  };
  const setPair = (sid: string, bid: string) =>
    void setQuery({
      beli: sid === DEFAULT_ID ? null : sid,
      jual: bid === DEFAULT_ID ? null : bid,
    });
  // Tinggi sudah termasuk navigator zoom bersama (pola Explorer "Jual + spread").
  const chartH = useChartHeight(250, 200);
  const spreadH = useChartHeight(210, 170);
  const [compareTab, setCompareTab] = useState(true);
  const [showAllPairs, setShowAllPairs] = useState(false);

  const sell = sellOptions.find((o) => o.id === sellId) as SpreadOption;
  // "Jual ke" hanya berisi pasangan sah; pilihan lama yang tidak sah pindah ke pasangan sah pertama.
  const buyChoices = buybackChoices(sell, buybackOptions);
  const pairBuy = resolveBuyback(sell, buybackOptions, buyId);
  const problem = pairProblem(sell, pairBuy);
  // Tanpa pasangan: `buy` hanya pengisi; semua turunan dijaga `problem`.
  const buy = pairBuy ?? sell;
  // Sumber grafik gramasi mengikuti buyback pasangan; pengguna tetap bisa memilih sumber lain.
  const pairBarId = pairBuy ? barIdForBuyback(pairBuy.id) : null;
  const [barId, setBarId] = useState(
    () => bars.find((b) => b.id === pairBarId)?.id ?? bars[0]?.id ?? '',
  );
  useEffect(() => {
    if (pairBarId && bars.some((b) => b.id === pairBarId)) setBarId(pairBarId);
  }, [pairBarId, bars]);
  const tabOpt = sellOptions.find((o) => o.id === 'tab') as SpreadOption;
  // Pembanding Tabungan Emas disembunyikan bila pasangan terpilih adalah Tabungan Emas sendiri.
  const canCompareTab = !problem && sell.id !== 'tab';
  const showTab = canCompareTab && compareTab;

  const needed = useMemo(
    () => [
      ...new Set([...(showTab ? [tabOpt.file] : []), ...(problem ? [] : [sell.file, buy.file])]),
    ],
    [showTab, tabOpt.file, problem, sell.file, buy.file],
  );
  const { files, loading, error } = useSeriesFiles(needed);

  const allDays: SpreadDay[] | null = useMemo(() => {
    const s = files[sell.file];
    const b = files[buy.file];
    return !problem && s && b ? pairDays(sell, s, buy, b) : null;
  }, [files, sell, buy, problem]);

  const lastDate = allDays?.at(-1)?.date ?? asOf;
  const { from, to } = rangeToDates(range, lastDate);
  const days = useMemo(() => (allDays ? sliceDays(allDays, from, to) : []), [allDays, from, to]);
  const stats = useMemo(() => spreadStats(days), [days]);
  const gaps = useMemo(
    () =>
      labelGaps(
        findGaps(
          days.map((d) => d.date),
          2,
          expectedFor(calendar, [sell.source, buy.source]),
        ),
      ),
    [days, calendar, sell.source, buy.source],
  );

  const sellSeries: TimeSeries = useMemo(
    () => ({
      id: 'sell',
      label: 'Harga jual',
      color: sell.color,
      points: days.map((d) => [d.date, d.sell]),
    }),
    [days, sell.color],
  );
  const buySeries: TimeSeries = useMemo(
    () => ({
      id: 'buyback',
      label: 'Buyback',
      color: sell.color,
      dashed: true,
      points: days.map((d) => [d.date, d.buyback]),
    }),
    [days, sell.color],
  );

  // Pembanding: spread Tabungan Emas pada rentang yang sama (hanya bila ditampilkan).
  const tabDays = useMemo(() => {
    const f = showTab ? files[tabOpt.file] : undefined;
    return f ? sliceDays(pairDays(tabOpt, f, tabOpt, f), from, to) : null;
  }, [showTab, files, tabOpt, from, to]);
  const pctSeries: TimeSeries[] = useMemo(() => {
    const out: TimeSeries[] = [];
    if (days.length > 0 && stats) {
      out.push({
        id: 'pct',
        label: sell.label,
        color: sell.color,
        highlightMin: true,
        endLabel: formatPct(days.at(-1)!.pct, 2, false),
        points: days.map((d) => [d.date, d.pct]),
      });
      out.push({
        id: 'pct-avg',
        label: 'Rata-rata rentang',
        color: 'gold',
        dashed: true,
        width: 1.2,
        legend: false,
        points: [
          [days[0]!.date, stats.avgPct],
          [days.at(-1)!.date, stats.avgPct],
        ],
      });
    }
    if (tabDays?.length) {
      out.push({
        id: 'pct-tab',
        label: 'Tabungan Emas',
        color: 'tab',
        width: 1.2,
        points: tabDays.map((d) => [d.date, d.pct]),
      });
    }
    return out;
  }, [days, stats, sell.label, sell.color, tabDays]);

  const chartRange = useMemo(() => (from ? { from, to } : undefined), [from, to]);
  const onChartRange = (r: ChartRange) => {
    if (r.from === from && r.to === to) return;
    setRange({ from: r.from, to: r.to });
  };

  const bar = bars.find((b) => b.id === barId) ?? bars[0];
  const barItems: BarItem[] = weightBarItems(bar?.rows ?? []);
  const barColor = bar?.color ?? 'ubs';
  const barMissing = (bar?.rows ?? []).filter((r) => r.value === null).length;

  const signal = spreadSignal(stats);
  const rangeLabel = rangeWords(range);
  const stampNote = [
    sell.source === buy.source ? '' : `buyback: ${buy.short}`,
    buy.id === 'g24-antam-np'
      ? 'buyback non-Pegadaian: untuk keping Antam yang dibeli di luar Pegadaian atau Galeri24 (lebih rendah dari buyback biasa)'
      : buy.id === 'g24-antam'
        ? 'buyback biasa: untuk keping Antam yang dibeli di Pegadaian atau Galeri24'
        : '',
    'dicocokkan pada brand, produk, dan gramasi yang sama di tanggal yang sama',
    sell.source === 'ubslifestyle' || buy.source === 'ubslifestyle'
      ? 'UBS Lifestyle memakai tahun produksi terbaru di tiap tanggal'
      : '',
    allDays && allDays.length > 0 && allDays.length < 30
      ? `baru ${allDays.length} hari memiliki jual dan buyback sekaligus`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const cmpMax = Math.max(0, ...compare.map((c) => c.pct ?? 0));
  const pairLabel = `${sell.label} → ${buy.label}`;
  const pairTitle = `${sell.label} → ${buy.short}`;
  const popular = POPULAR_PAIRS.filter(
    (p) =>
      sellOptions.some((o) => o.id === p.sell) && buybackOptions.some((o) => o.id === p.buyback),
  );
  const POPULAR_VISIBLE = 5;
  const activePopular = popular.findIndex((p) => p.sell === sellId && p.buyback === pairBuy?.id);
  const pairsExpanded = showAllPairs || activePopular >= POPULAR_VISIBLE;
  const shownPopular = pairsExpanded ? popular : popular.slice(0, POPULAR_VISIBLE);

  return (
    <>
      <section className="wrap pb-6">
        <Card pad className="flex flex-col gap-6">
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-end">
            <Field label="Beli di" hint="(harga jual)" htmlFor="buyAt">
              <select
                id="buyAt"
                className="field"
                value={sellId}
                onChange={(e) =>
                  setPair(
                    e.target.value,
                    resolveBuyback(
                      sellOptions.find((o) => o.id === e.target.value) as SpreadOption,
                      buybackOptions,
                      buyId,
                    )?.id ?? buyId,
                  )
                }
              >
                {sellOptions.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                    {buybackChoices(o, buybackOptions).length === 0 ? ' · tanpa buyback' : ''}
                  </option>
                ))}
              </select>
            </Field>
            <ArrowRight
              aria-hidden="true"
              className="mb-3 size-5 text-muted max-md:mb-0 max-md:rotate-90 max-md:justify-self-center"
            />
            <Field label="Jual ke" hint="(harga buyback)" htmlFor="sellTo">
              <select
                id="sellTo"
                className="field"
                value={pairBuy?.id ?? ''}
                disabled={!pairBuy}
                onChange={(e) => setPair(sellId, e.target.value)}
              >
                {pairBuy ? null : <option value="">Belum ada data buyback</option>}
                {buyChoices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="text-xs font-semibold">Pasangan populer</span>
            <div className="scroll-x -mx-4 flex min-w-0 gap-2 px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
              {shownPopular.map((p) => (
                <Chip
                  key={p.label}
                  on={p.sell === sellId && p.buyback === pairBuy?.id}
                  onClick={() => setPair(p.sell, p.buyback)}
                >
                  {p.label}
                </Chip>
              ))}
              {!pairsExpanded && popular.length > POPULAR_VISIBLE ? (
                <TextButton
                  onClick={() => setShowAllPairs(true)}
                  className="min-h-10 flex-none px-2 text-sm"
                >
                  +{popular.length - POPULAR_VISIBLE} lainnya
                </TextButton>
              ) : null}
            </div>
          </div>
          <p className="m-0 max-w-[720px] text-xs text-muted">
            Galeri24 membeli kembali Antam dengan dua harga:{' '}
            <strong className="font-semibold text-text">biasa</strong> untuk keping yang dibeli di
            Pegadaian atau Galeri24, dan{' '}
            <strong className="font-semibold text-text">non-Pegadaian</strong> (lebih rendah) untuk
            keping dari tempat lain. Pegadaian sendiri tidak memasang harga buyback emas batangan.
          </p>
        </Card>
      </section>

      {problem ? (
        <section className="wrap pb-6">
          <Card pad role="status" className="text-sm text-muted">
            {problem}
          </Card>
        </section>
      ) : (
        <section id="pasangan" className="wrap scroll-mt-6 pb-6">
          <Card pad>
            <CardHead
              title={pairTitle}
              sub={`per gram${
                days.length > 0
                  ? ` · ${formatDate(days[0]!.date)} – ${formatDate(days.at(-1)!.date)}`
                  : ''
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 max-sm:w-full lg:justify-end">
                <RangePresets value={range} onChange={setRange} />
                <RangeDates
                  value={range}
                  onChange={setRange}
                  lastDate={lastDate}
                  minDate={allDays?.[0]?.date}
                />
              </div>
            </CardHead>
            <div className="my-6 overflow-hidden rounded-control border border-line">
              <div className="cells grid-cols-2 lg:grid-cols-4">
                <Stat
                  marker={<Marker kind="today" />}
                  tone={signal?.wide ? 'down' : undefined}
                  label="Spread hari ini"
                  value={stats ? formatPct(stats.last.pct, 2, false) : EMPTY}
                  sub={
                    stats
                      ? `${formatRupiah(stats.last.spread)} per gram${
                          signal
                            ? ` · ${formatNumber(signal.ratio, 1)}× rata-rata${signal.wide ? ', melebar' : ''}`
                            : ''
                        }`
                      : 'Belum ada hari dengan jual dan buyback'
                  }
                />
                <Stat
                  label="Titik impas"
                  value={stats?.breakEven != null ? formatPct(stats.breakEven, 2) : EMPTY}
                  sub="kenaikan buyback yang dibutuhkan"
                />
                <Stat
                  marker={<Marker kind="dash" />}
                  label={`Rata-rata ${rangeLabel}`}
                  value={stats ? formatPct(stats.avgPct, 2, false) : EMPTY}
                  sub={stats ? `dari ${formatNumber(stats.count)} hari data` : EMPTY}
                />
                <Stat
                  marker={<Marker kind="min" />}
                  label={`Tersempit ${rangeLabel}`}
                  value={stats ? formatPct(stats.min.pct, 2, false) : EMPTY}
                  sub={stats ? formatDate(stats.min.date) : EMPTY}
                />
              </div>
            </div>
            <div className="min-w-0">
              {error ? (
                <Hint>Data gagal dimuat. Muat ulang halaman.</Hint>
              ) : loading || !allDays ? (
                <Hint>Memuat data…</Hint>
              ) : days.length === 0 ? (
                <Hint>
                  Belum ada hari dengan harga jual dan buyback sekaligus untuk pasangan dan rentang
                  ini.
                </Hint>
              ) : (
                <div className="flex min-w-0 flex-col gap-6">
                  <div className="min-w-0">
                    <p className="m-0 mb-2 text-sm font-semibold">Harga jual vs buyback</p>
                    <SpreadBandChart
                      sell={sellSeries}
                      buyback={buySeries}
                      gaps={gaps}
                      showZoom
                      range={chartRange}
                      onRangeChange={onChartRange}
                      ariaLabel={`Harga jual dan buyback ${pairLabel}`}
                      height={chartH}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                      <p className="m-0 text-sm font-semibold">Spread (jual − buyback) ÷ jual</p>
                      {canCompareTab ? (
                        <Chip on={compareTab} onClick={() => setCompareTab((v) => !v)}>
                          {compareTab ? <Check aria-hidden="true" /> : null}
                          Pembanding: Tabungan Emas
                        </Chip>
                      ) : null}
                    </div>
                    <TimeSeriesChart
                      series={pctSeries}
                      gaps={gaps}
                      showZoom
                      legend={false}
                      valueFormat="percent"
                      gridRight={64}
                      range={chartRange}
                      onRangeChange={onChartRange}
                      ariaLabel={`Spread persen ${pairLabel}`}
                      height={spreadH}
                    />
                  </div>
                </div>
              )}
            </div>
            <InfoPopover label="Sumber" ariaLabel="Sumber data" side="top" className="mt-6">
              <SourceStamp source={sell.source} date={stats?.last.date ?? asOf} bare>
                {stampNote || null}
              </SourceStamp>
              {showTab ? (
                <SourceStamp source="pegadaian" date={tabDays?.at(-1)?.date ?? asOf} bare>
                  Tabungan Emas, per gram (pembanding spread)
                </SourceStamp>
              ) : null}
            </InfoPopover>
          </Card>
        </section>
      )}

      <section className="wrap pb-6">
        <Card pad>
          <CardHead title="Spread % per gramasi hari ini" sub={bar?.note} className="mb-6">
            <select
              id="barSrc"
              aria-label="Sumber"
              className="field sm:w-60"
              value={bar?.id}
              onChange={(e) => setBarId(e.target.value)}
            >
              {bars.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </CardHead>
          {barItems.length > 0 ? (
            <BarChart
              items={barItems}
              color={barColor}
              ariaLabel="Spread persen per gramasi"
              decimals={1}
            />
          ) : (
            <Hint>Belum ada data.</Hint>
          )}
          {barMissing > 0 ? (
            <p className="m-0 mt-4 text-xs text-muted">
              {EMPTY} = sumber tidak menampilkan buyback untuk gramasi ini ({barMissing} gramasi).
            </p>
          ) : null}
          {barItems.length > 0 ? (
            <p className="m-0 mt-4 text-xs text-muted">
              {bar && bar.id === pairBarId
                ? '1 g = gramasi acuan yang dipakai grafik di atas. Gramasi lain tampil lebih pudar.'
                : '1 g = gramasi acuan. Gramasi lain tampil lebih pudar.'}
            </p>
          ) : null}
          {bar ? (
            <InfoPopover label="Sumber" ariaLabel="Sumber data" side="top" className="mt-6">
              <SourceStamp source={bar.source} date={bar.date ?? asOf} at={bar.at} bare>
                {bar.note}
              </SourceStamp>
            </InfoPopover>
          ) : null}
        </Card>
      </section>

      <section className="wrap">
        <Card className="overflow-hidden">
          <CardHead
            className="card-x card-y"
            title="Bolak-balik hari ini"
            sub="Spread per gram untuk tiap pasangan beli → jual kembali, dari yang tersempit. Pilih baris untuk melihat riwayatnya di atas. Tabungan emas tidak menanggung ongkos cetak per keping, sehingga biasanya lebih sempit."
          />
          <ul aria-label="Bolak-balik hari ini" className="m-0 list-none border-y border-line p-0">
            {compare.map((c, i) => {
              const on = c.sellId === sellId && c.buybackId === pairBuy?.id;
              return (
                <li
                  key={`${c.sellId}|${c.buybackId}`}
                  className="border-b border-line last:border-b-0"
                >
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setPair(c.sellId, c.buybackId);
                      document
                        .getElementById('pasangan')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={cn(
                      'card-x flex w-full cursor-pointer flex-col gap-2 py-3 text-left text-sm transition-colors focus-visible:-outline-offset-2',
                      on ? 'bg-goldsoft' : 'hover:bg-surface2',
                    )}
                  >
                    <span className="flex justify-between gap-3">
                      <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                        <BrandDot color={c.color} />
                        <span className="font-semibold">{c.name}</span>
                        <span className="text-muted">· {c.src}</span>
                        {i === 0 && c.pct !== null ? (
                          <span className="text-xs font-semibold text-gold-strong">tersempit</span>
                        ) : null}
                      </span>
                      <span className="font-semibold">{formatPct(c.pct, 2, false)}</span>
                    </span>
                    <span className="h-2 overflow-hidden rounded-mark bg-surface2">
                      <span
                        className={cn('block h-full rounded-mark', COLOR_CLASSES[c.color].bg)}
                        style={{
                          width: `${c.pct !== null && cmpMax > 0 ? ((c.pct / cmpMax) * 100).toFixed(1) : 0}%`,
                        }}
                      />
                    </span>
                    <span className="text-xs text-muted">
                      {c.sell !== null && c.buyback !== null
                        ? `jual ${formatRupiah(c.sell)} · buyback ${formatRupiah(c.buyback)}`
                        : 'Data belum lengkap'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {compare[0]?.date ? (
            <div className="card-x py-4">
              <InfoPopover label="Sumber" ariaLabel="Sumber data" side="top">
                <SourceStamp
                  source={compare[0].source}
                  date={compare[0].date}
                  at={compare[0].at}
                  bare
                >
                  Logam Mulia, UBS Lifestyle, Galeri24, Pegadaian
                </SourceStamp>
              </InfoPopover>
            </div>
          ) : null}
        </Card>
      </section>
    </>
  );
}
