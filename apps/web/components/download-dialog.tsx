'use client';

import { Download } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { dataUrl } from '@/lib/data/paths';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface DownloadDialogFile {
  /** Nama seri dalam kartu multi-berkas (mis. "Galeri24"); kosong untuk kartu satu berkas. */
  label: string;
  csv: string;
  json: string;
  rows: number;
}

type Format = 'csv' | 'json';

const FORMATS: { id: Format; title: string; hint: string }[] = [
  { id: 'csv', title: 'CSV', hint: 'Untuk Excel atau Google Sheets' },
  { id: 'json', title: 'JSON', hint: 'Untuk program atau skrip' },
];

const fileName = (path: string) => path.split('/').pop() ?? path;

/**
 * Tombol "Unduh data" + pop-up konfirmasi. Klik tombol tidak langsung mengunduh: pengguna memilih
 * seri (bila kartu punya beberapa berkas) dan format, melihat nama berkas, lalu menekan "Unduh".
 * Bentuk pop-up diatur `Modal`.
 */
export function DownloadDialog({
  title,
  files,
  range,
}: {
  title: string;
  files: DownloadDialogFile[];
  /** "4 Jan 2010 – 14 Nov 2026". */
  range: string;
}) {
  const [open, setOpen] = useState(false);
  const [fileIdx, setFileIdx] = useState(0);
  const [format, setFormat] = useState<Format>('csv');
  const groupName = useId();

  if (files.length === 0) return null;
  const file = files[fileIdx] ?? files[0]!;
  const path = format === 'csv' ? file.csv : file.json;

  const close = () => setOpen(false);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={`Unduh data ${title}`}
        className="w-full"
      >
        <Download aria-hidden="true" />
        Unduh data
      </Button>

      {open ? (
        <Modal
          title={title}
          onClose={close}
          footer={
            <>
              <Button variant="outline" onClick={close} className="max-sm:flex-1">
                Batal
              </Button>
              <a
                href={dataUrl(path)}
                download
                onClick={close}
                className={cn(buttonVariants(), 'max-sm:flex-1')}
              >
                <Download aria-hidden="true" />
                Unduh {format.toUpperCase()}
              </a>
            </>
          }
        >
          <div className="card-x card-y flex flex-col gap-6">
            {files.length > 1 ? (
              <Options legend="Seri">
                {files.map((f, i) => (
                  <Option
                    key={f.csv}
                    name={`${groupName}-file`}
                    checked={i === fileIdx}
                    onPick={() => setFileIdx(i)}
                    title={f.label}
                    hint={`${formatNumber(f.rows)} baris`}
                  />
                ))}
              </Options>
            ) : null}

            <Options legend="Format">
              {FORMATS.map(({ id, title: t, hint }) => (
                <Option
                  key={id}
                  name={`${groupName}-format`}
                  checked={format === id}
                  onPick={() => setFormat(id)}
                  title={t}
                  hint={hint}
                />
              ))}
            </Options>

            <div className="inset-note flex flex-col gap-1 text-xs text-muted">
              Berkas yang akan diunduh
              <span className="text-sm font-semibold break-all text-text">{fileName(path)}</span>
              <span>
                {formatNumber(file.rows)} baris · {range}
              </span>
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

function Options({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-semibold">{legend}</legend>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2">{children}</div>
    </fieldset>
  );
}

function Option({
  name,
  checked,
  onPick,
  title,
  hint,
}: {
  name: string;
  checked: boolean;
  onPick: () => void;
  title: string;
  hint: string;
}) {
  return (
    <label
      className={cn(
        'flex min-h-11 cursor-pointer flex-col justify-center rounded-control border px-3 py-2 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold',
        checked ? 'selected border-gold' : 'border-edge hover:border-text hover:bg-surface2',
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onPick} className="sr-only" />
      <span className="font-semibold">{title}</span>
      <span className="text-xs font-normal text-muted">{hint}</span>
    </label>
  );
}
