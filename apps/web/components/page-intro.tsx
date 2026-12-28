import type { ReactNode } from 'react';

/**
 * Pembuka halaman: judul serif dan satu kalimat penjelas (disembunyikan di HP agar alat langsung
 * terlihat, D-47). `<em>` di `title` = aksen emas. Tanpa eyebrow: menu sudah menandai halamannya.
 */
export function PageIntro({
  title,
  lead,
  leadOnMobile = false,
}: {
  title: ReactNode;
  lead?: ReactNode;
  leadOnMobile?: boolean;
}) {
  return (
    <section className="wrap pt-8 pb-6 max-sm:py-4">
      <h1 className="serif m-0 text-3xl max-sm:text-2xl">{title}</h1>
      {lead ? (
        <p
          className={`m-0 mt-2 max-w-[720px] text-base text-muted ${leadOnMobile ? '' : 'max-sm:hidden'}`}
        >
          {lead}
        </p>
      ) : null}
    </section>
  );
}
