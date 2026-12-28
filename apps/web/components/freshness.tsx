'use client';

import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { LiveDot } from '@/components/live-dot';
import { Button } from '@/components/ui/button';
import { useDismiss } from '@/components/use-dismiss';
import { useViewportClamp } from '@/components/use-viewport-clamp';
import { jakartaDateOf } from '@/lib/format';
import { cn } from '@/lib/utils';

const DAY_MS = 86_400_000;
/** Aturan "terkini" sama dengan titik hijau DataAge: umur data (tanggal WIB) ≤ 2 hari. */
const FRESH_MAX_DAYS = 2;

export interface FreshnessItem {
  id: string;
  name: string;
  /** Teks waktu siap tampil ("30 Okt · 18.32 WIB"). */
  when: string;
  /** Tanggal data terakhir (`YYYY-MM-DD`); null = belum ada data. */
  date: string | null;
}

/**
 * Tombol status pembaruan + panel per sumber. Umur dihitung di klien (situs statis): render awal
 * memakai `builtAt`, lalu waktu sebenarnya setelah hidrasi — sama seperti DataAge.
 */
export function Freshness({
  items,
  latestLabel,
  builtAt,
}: {
  items: FreshnessItem[];
  latestLabel: string;
  builtAt: string;
}) {
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => new Date(builtAt));
  useEffect(() => setNow(new Date()), []);
  const panelId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useViewportClamp(panelRef, open);
  useDismiss(boxRef, open, () => setOpen(false));

  const today = Date.parse(`${jakartaDateOf(now)}T00:00:00Z`);
  const isFresh = (date: string | null) =>
    date !== null && (today - Date.parse(`${date}T00:00:00Z`)) / DAY_MS <= FRESH_MAX_DAYS;
  const freshCount = items.filter((i) => isFresh(i.date)).length;
  // Teks hitungan memakai "data hari ini", bukan "terkini" (≤ 2 hari): sumber yang datanya kemarin
  // tidak ikut dihitung, agar sejalan dengan catatan "data 20 Nov" di kartu (P1, evaluasi 21 Nov).
  const todayIso = jakartaDateOf(now);
  const isToday = (date: string | null) => date === todayIso;
  const todayCount = items.filter((i) => isToday(i.date)).length;

  return (
    <div ref={boxRef} className="relative">
      <Button
        variant="outline"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className="font-normal"
      >
        <LiveDot live={freshCount === items.length} />
        <span>
          <b className="font-semibold">Diperbarui {latestLabel}</b>
          <span className="text-muted max-sm:hidden">
            {' '}
            · {todayCount} dari {items.length} sumber hari ini
          </span>
          <span className="text-muted sm:hidden">
            {' '}
            · {todayCount}/{items.length}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn('transition-transform', open && 'rotate-180')}
        />
      </Button>
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          className="absolute top-full left-0 z-10 mt-2 w-[min(760px,calc(100vw-32px))] overflow-hidden rounded-control border border-line bg-surface shadow-pop sm:w-[min(760px,calc(100vw-64px))]"
        >
          <ul
            aria-label="Pembaruan tiap sumber"
            className="cells m-0 list-none grid-cols-2 p-0 sm:grid-cols-3"
          >
            {items.map((i) => (
              <li key={i.id} className="flex flex-col gap-1 px-4 py-3">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'size-2 flex-none rounded-full',
                      isToday(i.date) ? 'bg-up' : isFresh(i.date) ? 'bg-gold' : 'bg-faint',
                    )}
                  />
                  {i.name}
                </span>
                <span className="text-xs text-muted">{i.when}</span>
                <span className="sr-only">
                  {isToday(i.date)
                    ? 'data hari ini'
                    : isFresh(i.date)
                      ? 'data 1–2 hari lalu'
                      : 'data lama'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
