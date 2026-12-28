import type { Metadata } from 'next';
import { Freshness, type FreshnessItem } from '@/components/freshness';
import { HomeEducation } from '@/components/home-education';
import { HomeMomen } from '@/components/home-momen';
import { PriceCard } from '@/components/price-card';
import { Card } from '@/components/ui/card';
import { Stat } from '@/components/ui/stat';
import { SITE_NAME, SITE_TAGLINE } from '@/components/site-header';
import { HomeMatrix } from '@/components/home-matrix';
import { HomeTrend } from '@/components/home-trend';
import { SOURCE_LABELS, type LatestSpot } from '@/lib/data';
import { readLatest, readMeta } from '@/lib/data/load-fs';
import {
  EMPTY,
  formatDate,
  formatDateLong,
  formatNumber,
  formatPct,
  formatRupiah,
  formatTimeWib,
  jakartaDateOf,
} from '@/lib/format';
import { compareOptions, comparePresetHref, todayCells } from '@/lib/bandingkan';
import { calendarFromMeta } from '@/lib/calendar';
import { explorerOptions } from '@/lib/explorer';
import { TREND_DEFS } from '@/lib/home-matrix';
import { buildMomen } from '@/lib/momen';
import { buildCards } from '@/lib/today';

const NA = 'Belum tersedia';

/** Pembanding dunia: empat angka berlabel (HP bertumpuk, tablet 2 kolom, desktop 4; D-54). */
function SpotStrip({ spot }: { spot: LatestSpot | null }) {
  const s = spot?.snapshot;
  const prem = spot?.premium_antam;
  const items: [string, string | null, string?][] = [
    ['Emas dunia', s ? `US$${formatNumber(s.xau_usd_oz, 2)}` : null, 'per troy ounce'],
    ['Kurs JISDOR', s ? `Rp${formatNumber(s.usd_idr, 0)}` : null, 'per US$'],
    ['Spot dalam rupiah', spot ? formatRupiah(spot.idr_gram) : null, 'per gram'],
    ['Premi Antam di atas spot', prem ? formatPct(prem.pct, 1) : null, 'harga jual 1 g'],
  ];
  return (
    <Card aria-label="Pembanding spot dunia" className="overflow-hidden">
      <div className="cells grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(([label, value, unit]) => (
          <Stat
            key={label}
            label={label}
            value={value ?? <span className="text-muted">{NA}</span>}
            sub={unit}
            className="sm:px-6"
          />
        ))}
      </div>
    </Card>
  );
}

function whenOf(source: string, date: string | null, at: string | null): string {
  if (!date) return EMPTY;
  if (source === 'ubslifestyle' || !at) return `data ${formatDate(date, false)}`;
  const verb =
    source === 'pegadaian' || source === 'galeri24' || source === 'hrtagold' ? 'harga terbit' : '';
  return `${formatDate(date, false)} · ${verb} ${formatTimeWib(at)}`.replace('  ', ' ');
}

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} · ${SITE_TAGLINE}` },
};

export default function HomePage() {
  const latest = readLatest();
  const meta = readMeta();
  const cards = buildCards(latest);
  const momen = buildMomen(cards);
  const cells = todayCells(latest);
  const trendOptions = compareOptions(explorerOptions(meta)).filter((o) =>
    TREND_DEFS.some(
      (d) =>
        d.source === o.source &&
        d.brand === o.brand &&
        d.product === o.product &&
        (d.linear || o.w === 1),
    ),
  );
  const asOf = meta.as_of ?? latest.as_of ?? new Date().toISOString().slice(0, 10);
  const macro = meta.sources.filter(
    (s) => s.kind === 'macro' && (s.id === 'xaus' || s.id === 'jisdor'),
  );

  const freshItems: FreshnessItem[] = [
    ...latest.sources.map((s) => ({
      id: s.source,
      name: SOURCE_LABELS[s.source],
      when: whenOf(s.source, s.last_data_date, s.source_updated_at),
      date: s.last_data_date,
    })),
    ...macro.map((s) => ({
      id: s.id,
      name: s.id === 'xaus' ? 'XAU/USD' : 'JISDOR',
      when: s.last_data_date ? formatDate(s.last_data_date, false) : 'belum ada data',
      date: s.last_data_date,
    })),
  ];
  const stamps = [
    ...latest.sources.map((s) => s.source_updated_at),
    ...macro.map((s) => s.source_updated_at),
  ].filter((x): x is string => !!x);
  const latestAt = stamps.length > 0 ? stamps.reduce((a, b) => (a > b ? a : b)) : null;
  const latestLabel = latestAt
    ? `${formatDate(jakartaDateOf(new Date(latestAt)), false)}, ${formatTimeWib(latestAt)}`
    : EMPTY;

  return (
    <>
      <section className="border-b border-line bg-hero">
        <div className="wrap flex flex-col gap-4 pt-8 pb-12 max-sm:pt-6 max-sm:pb-8">
          <div className="mb-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
            <div className="min-w-0">
              <h1 className="serif m-0 text-3xl max-sm:text-2xl">Harga emas hari ini</h1>
              <p className="m-0 mt-1 text-base">
                {latest.as_of ? formatDateLong(latest.as_of) : 'Harga per 1 gram'}
              </p>
              <p className="serif m-0 mt-2 text-lg text-gold-strong italic">{SITE_TAGLINE}</p>
              <p className="m-0 mt-2 max-w-[560px] text-sm text-muted">
                Harga jual, buyback, dan selisihnya untuk keping 1 gram, dari situs resmi
                masing-masing penerbit. Bukan rekomendasi investasi.
              </p>
            </div>
            <Freshness items={freshItems} latestLabel={latestLabel} builtAt={meta.built_at} />
          </div>

          {/* Momen hari ini (D-76): dihitung saat build dari kartu dan spark 30 hari. */}
          <HomeMomen items={momen} />

          {/* Satu grid kartu seragam (P7-10): HP 1 kolom, tablet 2, desktop 3. */}
          <div
            role="list"
            aria-label="Harga emas per penerbit"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {cards.map((c) => (
              <div key={c.id} role="listitem" className="flex min-w-0 flex-col">
                <PriceCard c={c} />
              </div>
            ))}
          </div>

          <SpotStrip spot={latest.spot} />
        </div>
      </section>

      <HomeMatrix
        cells={cells}
        compareHref={comparePresetHref(1, compareOptions(explorerOptions(meta)))}
      />
      <HomeTrend options={trendOptions} asOf={asOf} calendar={calendarFromMeta(meta)} />
      <HomeEducation />
    </>
  );
}
