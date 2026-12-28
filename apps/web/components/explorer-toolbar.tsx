'use client';

import { Check, SlidersHorizontal } from 'lucide-react';
import { type ReactNode, useId, useRef, useState } from 'react';
import { Chevron, Swatch } from '@/components/explorer-parts';
import { Button, TextButton } from '@/components/ui/button';
import { useDismiss } from '@/components/use-dismiss';
import { useViewportClamp } from '@/components/use-viewport-clamp';
import { COMPARE_DEFS } from '@/lib/bandingkan';
import { colorVar } from '@/lib/data';
import type { ExplorerOption } from '@/lib/explorer';
import { formatWeight } from '@/lib/format';
import { brandAvailability, SHOW_LABELS, SHOW_MODES, type ShowMode } from '@/lib/riwayat';
import { cn } from '@/lib/utils';

/**
 * Dropdown baris kontrol: tombol (`aria-expanded`) + panel yang menutup saat klik di luar, Escape
 * (fokus kembali ke tombol), atau fokus keluar. Di HP panel selebar baris kontrol (lembar), di
 * layar lebar menempel di bawah tombolnya.
 */
function Dropdown({
  trigger,
  panelLabel,
  panelClassName,
  children,
}: {
  trigger: ReactNode;
  panelLabel: string;
  panelClassName?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useViewportClamp(panelRef, open);
  useDismiss(boxRef, open, (why) => {
    setOpen(false);
    if (why === 'escape') btnRef.current?.focus();
  });
  return (
    <div
      ref={boxRef}
      className="flex min-w-0 sm:relative"
      onBlur={(e) => {
        if (open && !boxRef.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <Button
        ref={btnRef}
        variant="outline"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((o) => !o)}
        className="w-full font-normal"
      >
        {trigger}
        <Chevron open={open} className="ml-auto" />
      </Button>
      {open ? (
        <div
          ref={panelRef}
          id={panelId}
          role="group"
          aria-label={panelLabel}
          className={cn(
            'absolute z-40 mt-2 rounded-control border border-line bg-surface p-1 shadow-pop',
            // HP: selebar baris kontrol (jangkar = baris, bukan tombol); layar lebar: di bawah tombol.
            'top-full max-sm:inset-x-0 sm:left-0',
            panelClassName,
          )}
        >
          {children(() => {
            setOpen(false);
            btnRef.current?.focus();
          })}
        </div>
      ) : null}
    </div>
  );
}

function OptionList<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onPick: (v: T) => void;
}) {
  return (
    <ul aria-label={label} className="m-0 flex list-none flex-col gap-0.5 p-0">
      {options.map((o) => (
        <li key={o.value}>
          <button
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onPick(o.value)}
            className={cn(
              'flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-inner px-3 text-left text-sm',
              o.value === value ? 'selected' : 'text-text hover:bg-surface2',
            )}
          >
            {o.label}
            {o.value === value ? <Check aria-hidden="true" /> : null}
          </button>
        </li>
      ))}
    </ul>
  );
}

export interface ExplorerToolbarProps {
  options: readonly ExplorerOption[];
  weights: readonly number[];
  weight: number;
  onWeight: (w: number) => void;
  show: ShowMode;
  onShow: (v: ShowMode) => void;
  /** Id brand terpilih di URL (bisa memuat yang tak tersedia di gramasi ini). */
  brandIds: readonly string[];
  onBrands: (ids: string[]) => void;
  /** Mode seri manual: tiga dropdown diganti satu tombol. */
  manual: boolean;
  manualCount: number;
  onBack: () => void;
  advOpen: boolean;
  onOpenAdvanced: () => void;
}

/** Satu baris kontrol di atas grafik (D-71): Gramasi · Tampilkan · Brand, Lanjutan. Rentang ada di baris periode (D-72). */
export function ExplorerToolbar(p: ExplorerToolbarProps) {
  const rows = COMPARE_DEFS.map((d) => ({
    d,
    a: brandAvailability(d, p.weight, p.show, p.options),
  }));
  const availableIds = rows.filter((r) => r.a.ok).map((r) => r.d.id);
  const active = rows.filter((r) => r.a.ok && p.brandIds.includes(r.d.id));
  const toggle = (id: string) =>
    p.onBrands(p.brandIds.includes(id) ? p.brandIds.filter((x) => x !== id) : [...p.brandIds, id]);

  return (
    // HP: dua kolom sama lebar, semua berlabel; layar lebar: satu baris.
    <div className="relative mb-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
      {p.manual ? (
        <>
          <Button
            variant="outline"
            aria-haspopup="dialog"
            aria-expanded={p.advOpen}
            onClick={p.onOpenAdvanced}
          >
            Seri manual ({p.manualCount})
          </Button>
          <TextButton onClick={p.onBack} className="min-h-11 text-sm sm:px-2">
            Kembali ke pengaturan dasar
          </TextButton>
        </>
      ) : (
        <>
          <Dropdown
            panelLabel="Gramasi"
            panelClassName="min-w-[168px]"
            trigger={
              <>
                <span className="text-muted max-lg:hidden">Gramasi</span>
                <span className="font-semibold">{formatWeight(p.weight)}</span>
              </>
            }
          >
            {(close) => (
              <OptionList
                label="Pilih gramasi"
                options={p.weights.map((w) => ({ value: String(w), label: formatWeight(w) }))}
                value={String(p.weight)}
                onPick={(v) => {
                  p.onWeight(Number(v));
                  close();
                }}
              />
            )}
          </Dropdown>

          <Dropdown
            panelLabel="Tampilkan"
            panelClassName="min-w-[200px]"
            trigger={
              <>
                <span className="text-muted max-lg:hidden">Tampilkan</span>
                <span className="font-semibold">{SHOW_LABELS[p.show]}</span>
              </>
            }
          >
            {(close) => (
              <OptionList
                label="Pilih tampilan"
                options={SHOW_MODES.map((m) => ({ value: m, label: SHOW_LABELS[m] }))}
                value={p.show}
                onPick={(v) => {
                  p.onShow(v);
                  close();
                }}
              />
            )}
          </Dropdown>

          <Dropdown
            panelLabel="Brand"
            panelClassName="sm:w-[380px]"
            trigger={
              <>
                <span aria-hidden="true" className="flex items-center gap-0.5 max-lg:hidden">
                  {active.slice(0, 8).map(({ d }) => (
                    <span
                      key={d.id}
                      className="size-2 rounded-full"
                      style={{ background: colorVar(d.color) }}
                    />
                  ))}
                </span>
                <span className="font-semibold">{active.length} brand</span>
              </>
            }
          >
            {() => (
              <>
                <div className="flex min-h-11 items-center justify-between gap-3 px-3 text-xs">
                  <span className="text-muted">Brand · {formatWeight(p.weight)}</span>
                  <span className="flex items-center gap-4">
                    <TextButton onClick={() => p.onBrands(availableIds)}>Semua</TextButton>
                    <TextButton onClick={() => p.onBrands([])}>Kosongkan</TextButton>
                  </span>
                </div>
                <ul aria-label="Pilih brand" className="m-0 flex list-none flex-col gap-0.5 p-0">
                  {rows.map(({ d, a }) => {
                    const checked = a.ok && p.brandIds.includes(d.id);
                    return (
                      <li key={d.id}>
                        <label
                          className={cn(
                            'flex min-h-11 items-center gap-3 rounded-inner px-3 text-sm',
                            a.ok ? 'cursor-pointer hover:bg-surface2' : 'cursor-not-allowed',
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!a.ok}
                            onChange={() => toggle(d.id)}
                            className="checkbox"
                          />
                          <span className={cn('flex-none', !a.ok && 'opacity-40')}>
                            <Swatch color={d.color} dashed={d.dashed} />
                          </span>
                          <span className={cn('min-w-0 flex-1 truncate', !a.ok && 'text-faint')}>
                            {d.brandName}
                          </span>
                          <span className="min-w-0 flex-none truncate text-right text-xs text-muted">
                            <span className={a.ok ? undefined : 'text-faint'}>
                              {d.sourceName}
                              {a.ok ? (d.linear ? ' · per gram' : '') : ` · ${a.reason}`}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Dropdown>
        </>
      )}

      <Button
        variant="outline"
        aria-haspopup="dialog"
        aria-expanded={p.advOpen}
        aria-controls="explorer-advanced"
        onClick={p.onOpenAdvanced}
        className={cn('sm:ml-auto', p.manual && 'max-sm:col-span-2')}
      >
        <SlidersHorizontal aria-hidden="true" />
        Lanjutan
      </Button>
    </div>
  );
}
