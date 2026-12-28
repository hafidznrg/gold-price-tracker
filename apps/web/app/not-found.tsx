import Link from 'next/link';
import type { Metadata } from 'next';
import { PageIntro } from '@/components/page-intro';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = { title: 'Halaman tidak ditemukan' };

export default function NotFound() {
  return (
    <>
      <PageIntro
        title={
          <>
            Halaman <em>tidak ditemukan</em>
          </>
        }
        lead="Alamat ini tidak ada atau sudah dipindahkan. Kembali ke harga hari ini atau telusuri riwayat harga."
        leadOnMobile
      />
      <section className="wrap flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/">Ke Hari ini</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/explorer">Buka Riwayat harga</Link>
        </Button>
      </section>
    </>
  );
}
