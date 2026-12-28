import type { Metadata } from 'next';
import { DataAge } from '@/components/data-age';
import { PageIntro } from '@/components/page-intro';
import { DownloadDialog } from '@/components/download-dialog';
import { SectionHead } from '@/components/ui/card';
import { BrandDot } from '@/components/ui/controls';
import { variantLabel, type DownloadEntry } from '@/lib/data';
import { readMeta } from '@/lib/data/load-fs';
import { formatDate, formatNumber, formatRupiah, formatTimeWib, formatWeight } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Data',
  description:
    'Unduh data harga emas batangan Indonesia dan pembanding dunia (XAU/USD, USD/IDR) dalam format CSV dan JSON, diperbarui setiap hari.',
  openGraph: { title: 'Data' },
};

/** Keterangan kartu (teks mockup); kunci = `DownloadEntry.id`. Tanpa entri → tanpa keterangan. */
const DESC: Record<string, string> = {
  'logammulia-antam':
    '12 gramasi 0,5–1.000 g, butik Jakarta. Harga jual = Harga Dasar (belum termasuk PPh 0,25%); buyback hanya 1 g',
  'ubslifestyle-ubs': '13 pecahan 0,05–100 g, semua tahun produksi',
  'lotusarchi-lotusarchi':
    '10 gramasi 0,1–100 g dari situs resmi. Harga jual per keping; buyback hanya 1 g (per gram), sekali sehari, tanpa jam terbit',
  'hrtagold-emasku':
    'Gold 17 gramasi 0,1–1.000 g dan Prime 25/50/100 g (seri terpisah); harga jual dan buyback per keping, sekali sehari. Harga sudah termasuk pajak. Sejak 21 Nov 2026',
  'galeri24-fisik':
    'Antam, UBS, Galeri24, dan Lotus Archi (0,5–1.000 g); harga jual dan buyback, sekali sehari',
  'galeri24-antam-non-pegadaian':
    'Buyback Antam untuk keping yang dibeli di luar Pegadaian/Galeri24; lebih rendah dari buyback normal, hanya buyback',
  'pegadaian-fisik': 'Antam, UBS, Galeri24, dan Lotus Archi, 0,5–1.000 g; hanya harga jual',
  'pegadaian-pegadaian': 'Harga jual dan buyback, dicatat per 0,01 g',
  xau_usd_oz: 'Harian 5 tahun (futures GC=F via xaus) + rata-rata bulanan World Bank sejak 1996',
  usd_idr_jisdor: 'Kurs acuan Bank Indonesia, hari kerja',
  usd_idr_ecb: 'Dihitung dari EUR/IDR ÷ EUR/USD, 2 desimal',
  usd_idr_annual: 'World Bank WDI, rata-rata tahunan resmi untuk 1996–1998',
};

const BRAND_NAME = {
  antam: 'Antam',
  ubs: 'UBS',
  galeri24: 'Galeri24',
  pegadaian: '',
  lotusarchi: 'Lotus Archi',
  emasku: 'EMASKU',
} as const;

/** Baris "kapan": tanggal + jam bila sumber mencatat jam; Pegadaian = jam harga terbit. */
function whenText(d: DownloadEntry): string {
  if (!d.last_date) return '—';
  if (d.last?.kind === 'macro' && d.last.frequency === 'A')
    return `Tahun ${d.last.date.slice(0, 4)} · seri statis`;
  if (d.last_updated_at) {
    const verb =
      d.id.startsWith('pegadaian') || d.id.startsWith('galeri24') || d.id.startsWith('hrtagold')
        ? 'terbit '
        : '';
    return `${formatDate(d.last_date)} · ${verb}${formatTimeWib(d.last_updated_at)}`;
  }
  return formatDate(d.last_date);
}

/** Nilai terakhir: angka utama + keterangan (apa yang diukur, buyback bila ada). */
function valueParts(d: DownloadEntry): { main: string; caption: string } | null {
  const l = d.last;
  if (!l) return null;
  if (l.kind === 'macro') {
    return l.unit === 'USD/ozt'
      ? { main: `US$${formatNumber(l.value, 2)}`, caption: 'per troy ounce' }
      : {
          main: `Rp${formatNumber(l.value, Number.isInteger(l.value) ? 0 : 2)}`,
          caption: 'per US$',
        };
  }
  const brand = BRAND_NAME[l.brand];
  // Varian non-tahun (non_pegadaian): hanya buyback, bukan "produksi non_pegadaian".
  if (l.variant === 'non_pegadaian') {
    return {
      main: formatRupiah(l.buyback),
      caption: `Buyback ${brand ? `${brand} ` : ''}${formatWeight(l.w)} (non-Pegadaian)`,
    };
  }
  const what =
    l.product === 'gold_savings'
      ? `per ${formatWeight(l.w)}`
      : `${brand ? `${brand} ` : ''}${formatWeight(l.w)}${l.variant ? ` ${variantLabel(l.variant)}` : ''}`;
  const buyback = l.buyback === null ? '' : ` · buyback ${formatRupiah(l.buyback)}`;
  return { main: formatRupiah(l.sell), caption: `Harga jual ${what}${buyback}` };
}

function rangeText(d: DownloadEntry): string {
  if (!d.first_date) return '';
  if (d.static || !d.last_date) return `Sejak ${formatDate(d.first_date)}`;
  return `${formatDate(d.first_date)} – ${formatDate(d.last_date)}`;
}

/** Tiga baris subgrid (judul · nilai terakhir · unduh) agar isi kartu sebaris selalu sejajar. */
function DownloadCard({ d, builtAt }: { d: DownloadEntry; builtAt: string }) {
  const value = valueParts(d);
  const range = rangeText(d);
  return (
    <article className="card card-x card-y row-span-3 grid grid-rows-subgrid gap-4">
      <div>
        <h3 className="m-0 flex items-baseline gap-2 text-base font-semibold">
          <BrandDot color={d.color} />
          {d.label}
        </h3>
        {DESC[d.id] ? <p className="m-0 mt-1 text-xs text-muted">{DESC[d.id]}</p> : null}
      </div>

      <div className="inset-note flex flex-col gap-1 text-xs text-muted">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          Data terakhir
          <DataAge
            at={d.last_updated_at}
            date={d.last_date}
            isStatic={d.static}
            builtAt={builtAt}
            className="whitespace-nowrap"
          />
        </div>
        {value ? (
          <>
            <div className="figure text-lg text-text">{value.main}</div>
            <div>{value.caption}</div>
          </>
        ) : (
          <div className="text-sm">Belum ada data</div>
        )}
        <div>{whenText(d)}</div>
      </div>

      <div className="flex flex-col justify-end gap-3">
        <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted">
          <span>{range}</span>
          <span>{formatNumber(d.rows)} baris</span>
        </div>
        <DownloadDialog
          title={d.label}
          range={range}
          files={d.files.map((f) => ({ label: f.label, csv: f.csv, json: f.json, rows: f.rows }))}
        />
      </div>
    </article>
  );
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(270px,100%),1fr))] gap-4';

export default function DataPage() {
  const meta = readMeta();
  const groups = [
    {
      title: 'Harga ritel',
      sub: 'Emas batangan dan tabungan emas',
      items: meta.downloads.filter((d) => d.group === 'retail'),
    },
    {
      title: 'Pembanding dunia',
      sub: 'Harga emas dunia dan kurs USD/IDR',
      items: meta.downloads.filter((d) => d.group === 'macro'),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <>
      <PageIntro
        title={
          <>
            Unduh <em>setiap seri</em>
          </>
        }
        lead="Data mentah yang sama dengan yang dipakai grafik di situs ini, diperbarui otomatis setiap hari. Bebas dipakai untuk analisis pribadi. Format CSV UTF-8 dipisah koma, tanggal Asia/Jakarta."
      />
      {groups.map((g) => (
        <section key={g.title} className="wrap pb-12 last:pb-0">
          <SectionHead title={g.title} sub={g.sub} />
          <div className={GRID}>
            {g.items.map((d) => (
              <DownloadCard key={d.id} d={d} builtAt={meta.built_at} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
