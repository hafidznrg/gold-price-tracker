'use client';

import type { PriceSource } from '@gold/schema';
import { Plus, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import {
  AGG_OPTIONS,
  MODE_OPTIONS,
  PRICE_LABEL,
  seriesLabel,
  seriesMeta,
  seriesTitle,
  Swatch,
  uniq,
  uniqBy,
} from '@/components/explorer-parts';
import { RangeDates, type RangeValue } from '@/components/range-control';
import { Segmented } from '@/components/segmented';
import { Button, TextButton } from '@/components/ui/button';
import { Switch } from '@/components/ui/controls';
import { Modal } from '@/components/ui/modal';
import { PRODUCT_KIND_LABELS, SOURCE_LABELS, type PriceField, type ProductKind } from '@/lib/data';
import {
  encodePick,
  MAX_SERIES,
  optionBrandKey,
  optionBrandName,
  optionColor,
  type ExplorerOption,
  type SeriesPick,
  type ViewOptions,
} from '@/lib/explorer';
import { formatWeight } from '@/lib/format';

/** Seri yang sedang tampil/terdaftar: pilihan + opsi katalognya (+ warna/gaya mode dasar). */
export interface ListedSeries {
  pick: SeriesPick;
  opt: ExplorerOption;
  id: string;
  color?: string;
  dashed?: boolean;
}

/** Satu bagian pengaturan: judul 14 px tebal, isi di bawahnya. */
function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section
      aria-label={title}
      className="card-x card-y flex flex-col gap-3 border-t border-line first:border-t-0"
    >
      <div>
        <h3 className="m-0 text-sm font-semibold">{title}</h3>
        {sub ? <p className="m-0 mt-1 text-xs text-muted">{sub}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Label + dropdown di pembangun seri. */
function Pick({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [value: string, text: string])[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold">
      {label}
      <select
        className="field font-normal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map(([v, text]) => (
          <option key={v} value={v}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Pembangun seri manual (brand × sumber × gramasi × jenis harga, maks. `MAX_SERIES`). */
function SeriesBuilder({
  options,
  listed,
  perGram,
  onChange,
}: {
  options: ExplorerOption[];
  listed: ListedSeries[];
  perGram: boolean;
  onChange: (picks: SeriesPick[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<ProductKind>('fisik');
  const [brandSel, setBrandSel] = useState('antam');
  const [sourceSel, setSourceSel] = useState<PriceSource>('logammulia');
  const [wSel, setWSel] = useState('1');
  const [priceSel, setPriceSel] = useState<PriceField>('sell');

  const ofKind = options.filter((o) => o.kind === kind);
  // Antam non-Pegadaian (`antam_np`) tampil sebagai brand sendiri dan tidak digabung ke Antam.
  const brandOpts = uniqBy(ofKind, optionBrandKey);
  const brands = brandOpts.map(optionBrandKey);
  const brand = brands.includes(brandSel) ? brandSel : brands[0];
  const sources = uniq(ofKind.filter((o) => optionBrandKey(o) === brand).map((o) => o.source));
  const source = sources.includes(sourceSel) ? sourceSel : sources[0];
  const weights = ofKind
    .filter((o) => optionBrandKey(o) === brand && o.source === source)
    .sort((a, b) => a.w - b.w);
  const opt =
    weights.find((o) => String(o.w) === wSel) ?? weights.find((o) => o.w === 1) ?? weights[0];
  const prices = (['sell', 'buyback'] as const).filter((p) => opt?.first[p] != null);
  const price = prices.includes(priceSel) ? priceSel : prices[0];
  const candidate: SeriesPick | null =
    opt && price
      ? {
          source: opt.source,
          brand: opt.brand,
          w: opt.w,
          price,
          ...(opt.variant ? { variant: opt.variant } : {}),
        }
      : null;
  const duplicate = candidate ? listed.some((a) => a.id === encodePick(candidate)) : false;
  const full = listed.length >= MAX_SERIES;
  const addNote = duplicate
    ? 'Seri ini sudah ada di grafik.'
    : full
      ? `Maksimum ${MAX_SERIES} seri. Hapus salah satu untuk menambah.`
      : opt && !opt.first.buyback
        ? `${SOURCE_LABELS[opt.source]} tidak menampilkan buyback untuk gramasi ini.`
        : null;

  return (
    <div className="flex flex-col gap-3">
      {listed.length === 0 ? (
        <p className="inset-note m-0 text-sm text-muted">
          Belum ada seri. Tambahkan lewat tombol di bawah.
        </p>
      ) : (
        <ul className="m-0 list-none rounded-control bg-surface2 p-0">
          {listed.map((a) => (
            <li
              key={a.id}
              className="flex min-w-0 items-center gap-3 border-b border-line py-2 pr-1 pl-4 last:border-b-0"
            >
              <Swatch
                color={a.color ?? optionColor(a.opt)}
                dashed={a.dashed ?? a.pick.price === 'buyback'}
              />
              <div className="min-w-0 flex-1 break-words">
                <div className="text-sm font-semibold">
                  {seriesTitle(a.opt)} · {PRICE_LABEL[a.pick.price]}
                </div>
                <div className="text-xs text-muted">
                  {SOURCE_LABELS[a.opt.source]} · {seriesMeta(a.opt, a.pick.price, perGram)}
                </div>
              </div>
              <Button
                variant="ghost"
                icon
                aria-label={`Hapus series ${seriesLabel(a.opt, a.pick.price)}`}
                title="Hapus dari grafik"
                onClick={() => onChange(listed.filter((x) => x.id !== a.id).map((x) => x.pick))}
              >
                <X aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {!adding ? (
        <Button variant="outline" onClick={() => setAdding(true)}>
          <Plus aria-hidden="true" />
          Tambah seri
        </Button>
      ) : (
        <div role="group" aria-label="Tambah seri" className="flex flex-col gap-3">
          <Segmented
            label="Produk"
            className="w-full"
            options={(['fisik', 'tabungan'] as const).map((k) => ({
              value: k,
              label: PRODUCT_KIND_LABELS[k],
            }))}
            value={kind}
            onChange={setKind}
          />
          <div className="grid grid-cols-2 gap-3">
            <Pick
              label="Brand"
              options={brandOpts.map((o) => [optionBrandKey(o), optionBrandName(o)])}
              value={brand ?? ''}
              onChange={setBrandSel}
            />
            <Pick
              label="Sumber"
              options={sources.map((s) => [s, SOURCE_LABELS[s]])}
              value={source ?? ''}
              onChange={(v) => setSourceSel(v as PriceSource)}
            />
            <Pick
              label="Gramasi"
              options={weights.map((o) => [
                String(o.w),
                o.kind === 'tabungan' ? 'per gram' : formatWeight(o.w),
              ])}
              value={opt ? String(opt.w) : ''}
              onChange={setWSel}
            />
            <Pick
              label="Jenis harga"
              options={prices.map((p) => [p, PRICE_LABEL[p]])}
              value={price ?? ''}
              onChange={(v) => setPriceSel(v as PriceField)}
            />
          </div>
          {addNote ? (
            <p role="status" className="m-0 text-xs text-muted">
              {addNote}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button
              disabled={!candidate || duplicate || full}
              onClick={() => candidate && onChange([...listed.map((a) => a.pick), candidate])}
              className="flex-1"
            >
              Tambah ke grafik
            </Button>
            <Button variant="outline" onClick={() => setAdding(false)}>
              Tutup
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export interface AdvancedDialogProps {
  onClose: () => void;
  view: ViewOptions;
  onView: (patch: Partial<ViewOptions>) => void;
  range: RangeValue;
  onRange: (r: RangeValue) => void;
  lastDate: string;
  minDate?: string;
  options: ExplorerOption[];
  listed: ListedSeries[];
  manual: boolean;
  onPicks: (picks: SeriesPick[]) => void;
  onBack: () => void;
}

/** Pop-up Lanjutan (D-71). Perubahan langsung berlaku lewat URL; "Selesai" hanya menutup. */
export function AdvancedDialog(p: AdvancedDialogProps) {
  const daily = p.view.agg === 'd';
  return (
    <Modal
      id="explorer-advanced"
      title="Pengaturan lanjutan"
      onClose={p.onClose}
      footer={
        <>
          <TextButton disabled={!p.manual} onClick={p.onBack} className="min-h-11 text-sm">
            Kembali ke pengaturan dasar
          </TextButton>
          <Button onClick={p.onClose}>Selesai</Button>
        </>
      }
    >
      <Section title="Nilai">
        <Segmented
          label="Mode nilai"
          className="w-full"
          options={MODE_OPTIONS}
          value={p.view.mode}
          onChange={(mode) => p.onView({ mode })}
        />
      </Section>

      <Section title="Agregasi">
        <Segmented
          label="Agregasi"
          className="w-full"
          options={AGG_OPTIONS}
          value={p.view.agg}
          onChange={(agg) => p.onView({ agg })}
        />
        <Switch
          label="Pita min–maks"
          hint={
            daily
              ? 'Aktif saat agregasi mingguan/bulanan'
              : 'Rentang terendah–tertinggi dalam periode'
          }
          checked={p.view.band && !daily}
          disabled={daily}
          onChange={(band) => p.onView({ band })}
        />
        <Switch
          label="Isi hari tanpa data"
          hint="Pakai nilai sebelumnya, ditandai di tooltip"
          checked={p.view.ffill}
          onChange={(ffill) => p.onView({ ffill })}
        />
      </Section>

      <Section title="Rentang kustom">
        <RangeDates
          value={p.range}
          onChange={p.onRange}
          lastDate={p.lastDate}
          minDate={p.minDate}
        />
      </Section>

      <Section
        title="Seri manual"
        sub={
          p.manual
            ? 'Campur gramasi, jual/buyback, dan varian.'
            : 'Campur gramasi, jual/buyback, dan varian. Mengubah seri di sini beralih ke mode seri manual; pengaturan dasar tetap bisa dipulihkan.'
        }
      >
        <SeriesBuilder
          options={p.options}
          listed={p.listed}
          perGram={p.view.mode === 'gram'}
          onChange={p.onPicks}
        />
      </Section>
    </Modal>
  );
}
