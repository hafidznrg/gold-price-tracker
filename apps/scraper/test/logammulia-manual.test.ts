import { execFileSync } from 'node:child_process';
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { runInNewContext } from 'node:vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readClipboardPayload, runManual } from '../src/manual/logammulia';
import { CHART_BUYBACK, CHART_SELL, parse, type LogamMuliaRaw } from '../src/sources/logammulia';
import { ROOT, tempRoot } from './helpers';

const DATE = '2026-10-26';
const fixture: LogamMuliaRaw = JSON.parse(
  await readFile(
    path.join(ROOT, 'apps/scraper/test/fixtures/logammulia/harga-emas-2026-10-26.json'),
    'utf8',
  ),
);
const source = await readFile(
  path.join(ROOT, 'apps/scraper/scripts/logammulia-bookmarklet.js'),
  'utf8',
);

/** Jalankan bookmarklet di DOM tiruan; hasilnya isi clipboard atau pesan yang tampil. */
async function click(text: string, hostname = 'logammulia.com') {
  const charts = [{ id: CHART_SELL, data: fixture.chart.sell }];
  const box = { style: {}, textContent: '', append() {}, remove() {} };
  let copied = '';
  const context = {
    document: {
      body: { innerText: text, append() {} },
      createElement: () => box,
      // Grafik buyback baru ada setelah tab dibuka.
      querySelectorAll: () => [
        {
          textContent: 'Harga Jual',
          click: () => charts.push({ id: CHART_BUYBACK, data: fixture.chart.buyback }),
        },
      ],
    },
    window: {
      Apex: {
        get _chartInstances() {
          return charts.map(({ id, data }) => ({
            id,
            chart: { w: { config: { series: [{ data }] } } },
          }));
        },
      },
    },
    location: { hostname, origin: `https://${hostname}`, pathname: '/harga-emas' },
    navigator: { clipboard: { writeText: async (t: string) => void (copied = t) } },
    crypto,
    TextEncoder,
    Uint8Array,
    setTimeout: (fn: () => void) => void fn(),
  };
  await runInNewContext(source, context);
  return { copied, message: box.textContent };
}

describe('bookmarklet Logam Mulia (D-87)', () => {
  it('menyalin tabel + grafik yang diterima parser, tanpa nama akun', async () => {
    const { copied } = await click(fixture.text.replace('Daftar/Masuk', 'Budi Contoh'));
    expect(copied).toMatch(/^[\x20-\x7e]+$/);
    expect(copied).not.toContain('Budi');
    const { body } = readClipboardPayload(copied);
    const parseBody = (b: string) =>
      parse({ body: b, contentType: 'application/json', fetchedAt: '2026-10-26T03:00:00Z' });
    const full = parseBody(JSON.stringify(fixture));
    expect(parseBody(body)).toEqual(full);
    expect(full.rows).toHaveLength(12);
  });

  it('menolak halaman lain dan halaman tanpa tabel', async () => {
    expect(await click(fixture.text, 'logammulia.com.example.org')).toMatchObject({ copied: '' });
    const denied = await click('Access Denied');
    expect(denied.copied).toBe('');
    expect(denied.message).toContain('Gagal');
  });
});

describe('perintah lokal Logam Mulia (D-87)', () => {
  let repo: string;
  let remote: string;
  let clipboard: string;
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

  beforeEach(async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    // `--date` hanya menerima hari ini atau kemarin.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-26T03:00:00Z') });
    clipboard = (await click(fixture.text)).copied;
    repo = await tempRoot();
    remote = await mkdtemp(path.join(tmpdir(), 'remote-'));
    git(remote, 'init', '--quiet', '--bare');
    git(repo, 'init', '--quiet', '-b', 'main');
    git(repo, 'config', 'core.autocrlf', 'false');
    git(repo, 'config', 'user.name', 'uji');
    git(repo, 'config', 'user.email', 'uji@localhost');
    await mkdir(path.join(repo, 'data'));
    await writeFile(path.join(repo, 'data', '.gitkeep'), '');
    git(repo, 'add', '.');
    git(repo, 'commit', '--quiet', '-m', 'awal');
    git(repo, 'remote', 'add', 'origin', remote);
    git(repo, 'push', '--quiet', 'origin', 'main');
  });
  afterEach(async () => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    await rm(repo, { recursive: true, force: true });
    await rm(remote, { recursive: true, force: true });
  });
  const run = (over = {}) =>
    runManual({ repo, clipboard, date: DATE, dryRun: false, retryMs: 0, ...over });
  const commits = () => git(remote, 'rev-list', '--count', 'main');

  it('push yang ditolak sekali diulang; checkout pemilik tidak berubah', async () => {
    const hook = path.join(remote, 'hooks', 'pre-receive');
    await writeFile(hook, '#!/bin/sh\n[ -f ditolak ] && exit 0\ntouch ditolak\nexit 1\n');
    await chmod(hook, 0o755);
    const head = git(repo, 'rev-parse', 'HEAD');
    await writeFile(path.join(repo, 'catatan.txt'), 'belum di-commit');

    expect(await run()).toBe('pushed');
    expect(commits()).toBe('2');
    expect(git(remote, 'log', '-1', '--format=%s', 'main')).toMatch(/logammulia✓ \+12 .*browser/);
    expect(git(remote, 'show', 'main:data/prices/logammulia/2026.csv')).toContain('2540000');
    expect(git(repo, 'rev-parse', 'HEAD')).toBe(head);
    expect(git(repo, 'status', '--porcelain')).toBe('?? catatan.txt');
    expect(git(repo, 'worktree', 'list').split('\n')).toHaveLength(1);
  }, 30_000);

  it('uji coba, tanggal lain, isi rusak, dan clipboard asing tidak menghasilkan commit', async () => {
    expect(await run({ dryRun: true })).toBe('dry-run');
    vi.setSystemTime(new Date('2026-10-27T03:00:00Z'));
    await expect(run({ date: '2026-10-27' })).rejects.toThrow('berisi harga 2026-10-26');
    await expect(run({ clipboard: clipboard.replace('2,540,000', '2,541,000') })).rejects.toThrow(
      'ditolak',
    );
    await expect(run({ clipboard: 'teks biasa' })).rejects.toThrow('Clipboard');
    expect(commits()).toBe('1');
  }, 30_000);
});
