'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isActivePath, NAV_ITEMS } from '@/lib/nav';
import { cn } from '@/lib/utils';

/** Pil navigasi; di layar sempit mengisi baris sendiri dan bergulir horizontal bila perlu. */
export function SiteNav({ className }: { className?: string }) {
  const pathname = usePathname() ?? '/';
  return (
    <nav aria-label="Navigasi utama" className={cn('scroll-x -mx-3 flex gap-1', className)}>
      {NAV_ITEMS.map((item) => {
        const active = isActivePath(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center rounded-control px-3 text-sm whitespace-nowrap no-underline focus-visible:-outline-offset-2',
              active
                ? // gold-strong: kontras di atas goldsoft ≥ 4,5:1 di kedua tema (terang 5,0 vs gold 4,3).
                  'bg-goldsoft font-semibold text-gold-strong hover:text-gold-strong'
                : 'text-muted hover:bg-surface2 hover:text-text',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
