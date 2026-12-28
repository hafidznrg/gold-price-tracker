import { cn } from '@/lib/utils';
import { barLayout, type BarItem } from './bar-layout';
import { cssColor, formatPercent, type ValueFormat, valueFormatters } from './chart-theme';

export type { BarItem } from './bar-layout';

export interface BarChartProps {
  items: BarItem[];
  /** Format nilai di ujung batang. Default 'percent' (1 desimal, "4,8%"). */
  valueFormat?: ValueFormat;
  /** Desimal untuk 'percent' (default 1). */
  decimals?: number;
  /** Nilai penuh skala; default nilai terbesar. */
  max?: number;
  /** Warna default batang (token/warna). Default `ubs`. Item `highlight` tetap berwarna ini, batang lain memudar (D-52). */
  color?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Bar kecil HTML/CSS (tanpa ECharts) untuk "spread % per gramasi hari ini":
 * label kanan-rata · trek --surface2 · nilai tebal tabular. Nilai kosong → "—".
 */
export function BarChart({
  items,
  valueFormat = 'percent',
  decimals = 1,
  max,
  color = 'ubs',
  ariaLabel,
  className,
}: BarChartProps) {
  const pct =
    valueFormat === 'percent'
      ? (v: number | null) => formatPercent(v, decimals)
      : valueFormatters(valueFormat).tooltip;
  const rows = barLayout(items, max);
  const fill = (it: BarItem) => cssColor(it.color ?? color);
  // Ada sorotan → batang lain memudar; tanpa sorotan semua penuh.
  const hasHighlight = items.some((it) => it.highlight);
  const fade = (it: BarItem) => (hasHighlight && !it.highlight ? 0.45 : 1);

  return (
    <ul aria-label={ariaLabel} className={cn('m-0 flex list-none flex-col gap-2 p-0', className)}>
      {rows.map((r) => (
        <li
          key={r.item.label}
          className="grid grid-cols-[64px_minmax(0,1fr)_64px] items-center gap-3 text-sm"
        >
          <span
            className={cn(
              'truncate text-right',
              r.item.highlight ? 'font-semibold text-text' : 'text-muted',
            )}
          >
            {r.item.label}
          </span>
          <div className="h-4 overflow-hidden rounded-mark bg-surface2">
            <div
              className="h-full rounded-mark"
              style={{
                width: `${r.ratio * 100}%`,
                background: fill(r.item),
                opacity: fade(r.item),
              }}
            />
          </div>
          <span
            className={cn(
              r.item.highlight ? 'font-semibold' : 'text-muted',
              r.item.value === null && 'font-normal text-muted',
            )}
          >
            {pct(r.item.value)}
          </span>
        </li>
      ))}
    </ul>
  );
}
