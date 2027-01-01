/**
 * D-87: harga Logam Mulia harian dari halaman yang dibuka pemilik di browser biasa.
 *
 *   pnpm logammulia                 # clipboard → validasi → commit → push ke main
 *   pnpm logammulia --dry-run       # sama, tanpa commit dan push
 *   pnpm logammulia --bookmarklet   # salin alamat bookmarklet ke clipboard (pasang sekali)
 */
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { jakartaDate } from '@gold/schema';
import { ManualError, runManual } from '../src/manual/logammulia';

const CLIPBOARD: Partial<
  Record<NodeJS.Platform, { read: [string, string[]]; write: [string, string[]] }>
> = {
  win32: {
    read: ['powershell.exe', ['-NoProfile', '-Command', 'Get-Clipboard -Raw']],
    write: ['clip.exe', []],
  },
  darwin: { read: ['pbpaste', []], write: ['pbcopy', []] },
};

const here = path.dirname(fileURLToPath(import.meta.url));

async function run(): Promise<void> {
  const { values } = parseArgs({
    options: {
      'dry-run': { type: 'boolean', default: false },
      bookmarklet: { type: 'boolean', default: false },
    },
  });
  const clipboard = CLIPBOARD[process.platform];
  if (!clipboard) throw new ManualError(`Clipboard di ${process.platform} belum didukung.`);

  if (values.bookmarklet) {
    const source = await readFile(path.join(here, 'logammulia-bookmarklet.js'), 'utf8');
    execFileSync(...clipboard.write, { input: `javascript:${encodeURIComponent(source)}` });
    console.log('Alamat bookmarklet tersalin. Buat bookmark baru, lalu tempel di kolom URL.');
    return;
  }

  const result = await runManual({
    repo: path.resolve(here, '../../..'),
    clipboard: execFileSync(...clipboard.read, { encoding: 'utf8' }),
    date: jakartaDate(Date.now()),
    dryRun: values['dry-run'],
  });
  console.log(
    {
      pushed: 'Selesai: data sudah di-push ke main.',
      'dry-run': 'Uji coba: tidak ada yang di-commit.',
      unchanged: 'Tidak ada perubahan data.',
    }[result],
  );
}

try {
  await run();
} catch (err) {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
}
