import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

/** Tautan lanjutan ke halaman lain: teks emas tebal dengan panah. Area tekan 44 px. */
export function ActionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group -my-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold whitespace-nowrap no-underline"
    >
      {children}
      <ArrowRight aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
