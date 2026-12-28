'use client';

import {
  ArrowLeftRight,
  Calculator,
  ChartLine,
  Database,
  Ellipsis,
  House,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { useDismiss } from '@/components/use-dismiss';
import { ThemeToggle } from '@/components/theme-toggle';
import { isActivePath, NAV_ITEMS } from '@/lib/nav';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = {
  '/': House,
  '/explorer': ChartLine,
  '/spread': ArrowLeftRight,
  '/kalkulator': Calculator,
  '/kelipatan': TrendingUp,
  '/data': Database,
};

const MAIN = NAV_ITEMS.filter((i) => !i.more);
const MORE = NAV_ITEMS.filter((i) => i.more);

const TAB =
  'flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-control text-xs no-underline focus-visible:-outline-offset-2';
const ACTIVE = 'bg-goldsoft font-semibold text-gold-strong hover:text-gold-strong';
const IDLE = 'text-muted hover:text-text';

/**
 * Menu bawah HP (< 640 px, design system Momen Emas, D-53): empat halaman utama + "Lainnya"
 * (Kalkulator, Kelipatan, Data, tombol tema). Tinggi 64 px di luar safe-area.
 */
export function BottomNav() {
  const pathname = usePathname() ?? '/';
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLElement>(null);
  const moreActive = MORE.some((i) => isActivePath(pathname, i.href));

  useEffect(() => setOpen(false), [pathname]);

  useDismiss(rootRef, open, () => setOpen(false));

  return (
    <nav
      ref={rootRef}
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden"
    >
      {open ? (
        <div
          id={panelId}
          className="absolute inset-x-4 bottom-full mb-2 flex flex-col gap-0.5 rounded-control border border-line bg-surface p-1 shadow-pop"
        >
          {MORE.map((item) => {
            const Icon = ICONS[item.href] ?? Ellipsis;
            const active = isActivePath(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center gap-3 rounded-inner px-3 text-sm no-underline',
                  active ? ACTIVE : 'text-text hover:bg-surface2 hover:text-text',
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
          <ThemeToggle withLabel />
        </div>
      ) : null}
      <div className="flex h-16 items-stretch gap-0.5 p-1">
        {MAIN.map((item) => {
          const Icon = ICONS[item.href] ?? Ellipsis;
          const active = isActivePath(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(TAB, active ? ACTIVE : IDLE)}
            >
              <Icon className="size-5" aria-hidden="true" />
              <span className="max-w-full truncate">{item.short ?? item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((v) => !v)}
          className={cn(TAB, 'cursor-pointer', moreActive || open ? ACTIVE : IDLE)}
        >
          <Ellipsis className="size-5" aria-hidden="true" />
          <span>Lainnya</span>
        </button>
      </div>
    </nav>
  );
}
