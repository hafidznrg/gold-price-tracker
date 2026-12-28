'use client';

import { Segmented } from '@/components/segmented';
import { RANGE_PRESETS, rangeToDates, type RangeValue } from '@/lib/range';

export type { RangePreset, RangeValue } from '@/lib/range';

const PRESETS = RANGE_PRESETS.map((p) => ({ value: p, label: p }));

/** Rentang siap pakai: 7H · 1B · 3B · 6B · YTD · 1T · Semua. */
export function RangePresets({
  value,
  onChange,
}: {
  value: RangeValue;
  onChange: (value: RangeValue) => void;
}) {
  return (
    <Segmented
      label="Rentang waktu"
      options={PRESETS}
      value={typeof value === 'string' ? value : null}
      onChange={onChange}
    />
  );
}

/**
 * Rentang bebas (dua input tanggal). `lastDate` = tanggal data terakhir (batas atas), `minDate` =
 * tanggal data paling awal (isi "dari" untuk Semua). Memanggil `onChange` bila keduanya terisi dan
 * from ≤ to.
 */
export function RangeDates({
  value,
  onChange,
  lastDate,
  minDate,
}: {
  value: RangeValue;
  onChange: (value: RangeValue) => void;
  lastDate: string;
  minDate?: string;
}) {
  const { from, to } = rangeToDates(value, lastDate);
  const fromValue = from ?? minDate ?? '';

  function setCustom(next: { from?: string; to?: string }) {
    const f = next.from ?? fromValue;
    const t = next.to ?? to;
    if (f && t && f <= t) onChange({ from: f, to: t });
  }

  return (
    <div className="grid w-full grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:max-w-80">
      <input
        id="range-from"
        type="date"
        aria-label="Tanggal awal"
        value={fromValue}
        min={minDate}
        max={to}
        onChange={(e) => setCustom({ from: e.target.value })}
        className="field"
      />
      <span className="text-muted">–</span>
      <input
        id="range-to"
        type="date"
        aria-label="Tanggal akhir"
        value={to}
        min={fromValue || minDate}
        max={lastDate}
        onChange={(e) => setCustom({ to: e.target.value })}
        className="field"
      />
    </div>
  );
}
