import { ChevronDown } from 'lucide-react';
import { Card, SectionHead } from '@/components/ui/card';

const TERMS = [
  {
    title: 'Harga jual',
    body: 'Harga yang Anda bayar untuk membeli satu keping dari penerbit.',
  },
  {
    title: 'Buyback',
    body: 'Harga yang dibayar penerbit bila Anda menjual kembali kepingnya.',
  },
  {
    title: 'Spread (selisih jual-beli)',
    body: 'Kerugian bila dibeli lalu langsung dijual lagi. Makin kecil, makin cepat balik modal.',
  },
  {
    title: 'Premi di atas spot',
    body: 'Seberapa mahal emas batangan dibanding harga emas dunia dalam rupiah.',
  },
] as const;

const FAQ = [
  {
    q: 'Kapan harga diperbarui?',
    a: 'Logam Mulia, UBS, dan Galeri24 dicek setiap pagi (Galeri24 menerbitkan harga sekali sehari); Pegadaian di empat slot sepanjang hari. Jam pembaruan tiap sumber terlihat di tombol "Diperbarui" di atas.',
  },
  {
    q: 'Kenapa harga Antam di Logam Mulia dan Pegadaian berbeda?',
    a: 'Harga Logam Mulia adalah harga dasar sebelum PPh 0,25%, sedangkan Pegadaian menjual dengan harganya sendiri.',
  },
  {
    q: 'Kenapa Antam punya dua harga buyback di Galeri24?',
    a: 'Galeri24 membeli kembali keping Antam yang dibeli di Pegadaian atau Galeri24 dengan harga buyback normal. Keping dari tempat lain dihargai lebih rendah (non-Pegadaian), sekitar 1–1,5% di bawahnya. Keduanya kami simpan sebagai seri terpisah.',
  },
  {
    q: 'Apakah situs ini menjual emas?',
    a: 'Tidak. Ini proyek non-komersial tanpa sponsor; datanya bisa diunduh bebas di halaman Data.',
  },
] as const;

/** Edukasi singkat + FAQ di bawah tabel beranda (teks dari mockup Main-v2). */
export function HomeEducation() {
  return (
    <section className="wrap grid gap-x-6 gap-y-12 pt-12 lg:grid-cols-2">
      <div className="min-w-0">
        <SectionHead title="Cara membaca angka ini" />
        <Card className="overflow-hidden">
          <dl className="cells m-0 grid-cols-1 sm:grid-cols-2">
            {TERMS.map((t) => (
              <div key={t.title} className="card-x card-y">
                <dt className="text-sm font-semibold">{t.title}</dt>
                <dd className="m-0 mt-1 text-sm text-muted">{t.body}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
      <div className="min-w-0">
        <SectionHead title="Pertanyaan umum" />
        <Card className="overflow-hidden">
          {FAQ.map((f) => (
            <details key={f.q} className="group border-b border-line last:border-b-0">
              <summary className="card-x flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-sm font-semibold hover:bg-surface2 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
                {f.q}
                <ChevronDown
                  aria-hidden="true"
                  className="text-muted transition-transform group-open:rotate-180"
                />
              </summary>
              <p className="card-x m-0 pb-4 text-sm text-muted">{f.a}</p>
            </details>
          ))}
        </Card>
      </div>
    </section>
  );
}
