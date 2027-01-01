import { describe, expect, it } from 'vitest';
import { expandCatalog, type PriceRow } from '@gold/schema';
import { buildOutputs } from './build/outputs';
import type { SeriesFile } from './data/types';
import { explorerOptions, seriesPoints } from './explorer';
import { buildMomen } from './momen';
import { buildOptions, pairDays, todayPair, ubsYear } from './spread';
import { buildCards } from './today';

// D-88: 1 Jan 2027 UBS Lifestyle mengganti label "Tahun 2026" menjadi "Tahun 2027". Riwayat label
// lama harus tetap tersambung di kartu, Riwayat harga, Spread, dan "Momen hari ini".

const ubs = (
  date: string,
  variant: string,
  sell: number | null,
  buyback: number | null,
): PriceRow => ({
  date,
  source: 'ubslifestyle',
  brand: 'ubs',
  product: 'gold_bar',
  variant,
  weight_g: 1,
  location: '',
  sell_price: sell,
  buyback_price: buyback,
  source_updated_at: null,
  scraped_at: `${date}T06:20:00Z`,
  run_id: 'r',
  origin: variant === '' ? 'backfill' : 'scrape',
});

const dec = (day: number) => `2026-12-${String(day).padStart(2, '0')}`;

/** 12–31 Des berlabel 2026 (jual 2.000.012 → 2.000.031), lalu `extra`. */
function build(extra: PriceRow[]) {
  const prices = [
    ubs('2026-10-20', '', null, 1_800_000),
    ...Array.from({ length: 20 }, (_, i) => ubs(dec(12 + i), '2026', 2_000_012 + i, 1_900_012 + i)),
    ...extra,
  ];
  const { latest, meta, files } = buildOutputs({
    builtAt: new Date('2027-01-01T10:00:00Z'),
    prices,
    macro: [],
    spot: null,
    sources: { sources: [], macro_series: [] },
    status: {},
    catalog: expandCatalog({ items: [] }),
    events: [],
  });
  const file = JSON.parse(
    files.find((f) => f.path === 'series/ubslifestyle-ubs.json')!.content,
  ) as SeriesFile;
  return { latest, meta, file, card: latest.highlights[0]! };
}

describe('pergantian tahun produksi UBS (D-88)', () => {
  const { latest, meta, file, card } = build([ubs('2027-01-01', '2027', 2_000_000, 1_900_040)]);

  it('kartu beranda: pembanding kemarin dan spark dari label 2026', () => {
    expect(card).toMatchObject({
      variant: '2027',
      prev: { date: '2026-12-31', sell: 2_000_031, buyback: 1_900_031 },
      change: { sell: { abs: -31 }, buyback: { abs: 9 } },
    });
    expect(card.spark.sell.filter((v) => v !== null)).toHaveLength(21);
    expect(card.spark.spliced_from).toBe('2026');
  });

  it('Riwayat harga: satu seri tanpa putus sejak data pertama', () => {
    const [opt, ...rest] = explorerOptions(meta);
    expect(rest).toEqual([]);
    expect(opt!.first).toEqual({ sell: '2026-12-12', buyback: '2026-10-20' });
    const sell = seriesPoints(file, opt!, 'sell');
    expect(sell).toHaveLength(21);
    expect(sell.slice(-2)).toEqual([
      { date: '2026-12-31', value: 2_000_031 },
      { date: '2027-01-01', value: 2_000_000 },
    ]);
    expect(seriesPoints(file, opt!, 'buyback')).toHaveLength(22);
  });

  it('Spread: riwayat jual dan buyback mencakup kedua label', () => {
    const o = buildOptions(latest);
    const sell = o.sell.find((x) => x.id === 'ubsl-ubs')!;
    const buy = o.buyback.find((x) => x.id === 'ubsl-ubs')!;
    expect(sell.label).toContain('produksi 2027');
    expect(pairDays(sell, file, buy, file)).toHaveLength(21);
    expect(todayPair(latest, sell, buy)).toMatchObject({ sell: 2_000_000, buyback: 1_900_040 });
  });

  it('dua label di tanggal yang sama: tahun terbaru menang, tanpa titik ganda', () => {
    const both = build([
      ubs('2027-01-01', '2026', 1_500_000, 1_400_000),
      ubs('2027-01-01', '2027', 2_000_000, 1_900_040),
    ]);
    expect(ubsYear(both.latest)).toBe('2027');
    expect(both.card.prev).toMatchObject({ date: '2026-12-31', sell: 2_000_031 });
    const sell = seriesPoints(both.file, explorerOptions(both.meta)[0]!, 'sell');
    expect(sell).toHaveLength(21);
    expect(sell.at(-1)).toEqual({ date: '2027-01-01', value: 2_000_000 });
  });

  it('titik terendah 30 hari dinilai dari riwayat tersambung', () => {
    const momen = (l: typeof latest) => buildMomen(buildCards(l)).map((m) => m.text);
    expect(momen(latest)).toContain('Harga jual semua 1 brand ada di titik terendah 30 hari.');
    const mid = build([ubs('2027-01-01', '2027', 2_000_020, 1_900_040)]);
    expect(momen(mid.latest).join()).not.toContain('titik');
  });
});
