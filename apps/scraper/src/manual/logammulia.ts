import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { main } from '../main';
import type { MergeSummary } from '../pipeline/merge';

// D-87: isi clipboard dari bookmarklet → scrape --raw → merge → commit → push. Seperti
// ops/vps-jisdor/run.sh, data dikerjakan di worktree sementara dari origin/main, jadi checkout
// pemilik (cabang, perubahan yang belum di-commit) tidak tersentuh.

export class ManualError extends Error {}

export interface ManualOptions {
  repo: string;
  clipboard: string;
  /** Tanggal Jakarta hari ini; data tanggal lain ditolak (tab lama atau harga belum terbit). */
  date: string;
  dryRun: boolean;
  retryMs?: number;
}

/** `{sha256, body}` dari bookmarklet. Hash diperiksa oleh `scrape --raw-sha256`. */
export function readClipboardPayload(text: string): { sha256: string; body: string } {
  try {
    const p = JSON.parse(text);
    if (typeof p?.sha256 === 'string' && typeof p?.body === 'string') {
      return { sha256: p.sha256, body: p.body };
    }
  } catch {
    // pesan yang sama di bawah
  }
  throw new ManualError(
    'Clipboard tidak berisi data Logam Mulia. Buka halaman harga, klik bookmarklet, lalu ulangi.',
  );
}

export async function runManual(opts: ManualOptions): Promise<'pushed' | 'dry-run' | 'unchanged'> {
  const { sha256, body } = readClipboardPayload(opts.clipboard);
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });

  const work = await mkdtemp(path.join(tmpdir(), 'logammulia-'));
  const tree = path.join(work, 'repo');
  const raw = path.join(work, 'raw.json');
  const out = path.join(work, 'out');
  const summaryFile = path.join(work, 'summary.json');
  try {
    git(opts.repo, 'fetch', '--quiet', 'origin', 'main');
    git(opts.repo, 'worktree', 'add', '--quiet', '--detach', tree, 'origin/main');
    await mkdir(out);
    await writeFile(raw, body);

    const target = path.join(out, 'logammulia');
    const args = ['--root', tree, '--source', 'logammulia', '--date', opts.date, '--out', target];
    const code = await main(['scrape', ...args, '--raw', raw, '--raw-sha256', sha256]);
    if (code === 2) throw new ManualError('Data ditolak sebelum dibaca; lihat pesan di atas.');
    // Hasil gagal tidak di-commit: cukup klik bookmarklet lagi, tidak perlu tercatat sebagai run.
    const run = JSON.parse(await readFile(path.join(target, 'run.json'), 'utf8'));
    if (run.data_date && run.data_date !== opts.date) {
      throw new ManualError(
        `Halaman berisi harga ${run.data_date}, bukan ${opts.date}. Muat ulang halaman; bila sama, harga hari ini belum terbit.`,
      );
    }
    if (run.status !== 'success') {
      throw new ManualError(`Data tidak lolos (${run.status}): ${run.error_message ?? '-'}`);
    }

    for (let attempt = 1; attempt <= 3; attempt++) {
      git(opts.repo, 'fetch', '--quiet', 'origin', 'main');
      git(tree, 'reset', '--quiet', '--hard', 'origin/main'); // hanya worktree sementara
      git(tree, 'clean', '-fdq');
      const mergeArgs = ['--root', tree, '--in', out, '--expected', 'logammulia'];
      const merged = await main([
        'merge',
        ...mergeArgs,
        '--date',
        opts.date,
        '--summary',
        summaryFile,
      ]);
      if (merged !== 0) throw new ManualError('merge gagal; tidak ada yang di-commit.');
      git(tree, 'add', 'data');
      if (git(tree, 'diff', '--cached', '--name-only').trim() === '') return 'unchanged';
      if (opts.dryRun) {
        console.log(git(tree, 'diff', '--cached', '--', 'data/prices'));
        return 'dry-run';
      }
      const summary: MergeSummary = JSON.parse(await readFile(summaryFile, 'utf8'));
      git(tree, 'commit', '--quiet', '-m', `${summary.commit_message} (browser)`);
      try {
        git(tree, 'push', '--quiet', 'origin', 'HEAD:main');
        return 'pushed';
      } catch {
        console.log(`push ke-${attempt} ditolak`);
        if (attempt < 3) await new Promise((r) => setTimeout(r, attempt * (opts.retryMs ?? 5_000)));
      }
    }
    throw new ManualError('push gagal 3 kali; data belum tersimpan. Jalankan lagi nanti.');
  } finally {
    try {
      git(opts.repo, 'worktree', 'remove', '--force', tree);
    } catch {
      // worktree belum sempat dibuat
    }
    await rm(work, { recursive: true, force: true });
  }
}
