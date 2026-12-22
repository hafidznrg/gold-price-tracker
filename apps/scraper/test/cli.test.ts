import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EXIT, main } from '../src/main';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

describe('cli', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  afterEach(() => {
    log.mockClear();
    error.mockClear();
  });

  it('tanpa argumen → usage, kode 2', async () => {
    expect(await main([])).toBe(EXIT.USAGE);
    expect(log.mock.calls.join('\n')).toContain('Pemakaian');
  });

  it('perintah tidak dikenal → kode 2', async () => {
    expect(await main(['deploy'])).toBe(EXIT.USAGE);
  });

  it('--root wajib absolut', async () => {
    expect(await main(['check'])).toBe(EXIT.USAGE);
    expect(await main(['check', '--root', 'relative/path'])).toBe(EXIT.USAGE);
    expect(error.mock.calls.join('\n')).toContain('absolut');
  });

  it('opsi tak dikenal ditolak', async () => {
    expect(await main(['check', '--root', ROOT, '--nope'])).toBe(EXIT.USAGE);
  });

  it('check memvalidasi config repo', async () => {
    expect(await main(['check', '--root', ROOT])).toBe(EXIT.OK);
    expect(log.mock.calls.join('\n')).toMatch(/sources:\s+9 \(9 aktif\)/);
  });

  it('plan/scrape/merge memvalidasi argumen wajib', async () => {
    expect(await main(['plan', '--root', ROOT, '--workflow', 'nope'])).toBe(EXIT.USAGE);
    expect(await main(['scrape', '--root', ROOT, '--source', 'ubslifestyle'])).toBe(EXIT.USAGE);
    expect(error.mock.calls.join('\n')).toContain('--out wajib diisi');
    expect(await main(['merge', '--root', ROOT, '--in', 'rel/out'])).toBe(EXIT.USAGE);
    expect(await main(['merge', '--root', ROOT, '--in', ROOT, '--expected', 'tokopedia'])).toBe(
      EXIT.USAGE,
    );
  });

  it('scrape --raw: isi file dipakai tanpa fetch, dan ditolak bila SHA-256 tidak cocok (D-82)', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'raw-'));
    try {
      const file = path.join(dir, 'raw.json');
      const out = path.join(dir, 'out');
      // Bukan raw yang sah: parser menolaknya, bukti bahwa isi file sampai ke parser.
      const body = '{"text":1}';
      await writeFile(file, `${body}\n`);
      const sha = createHash('sha256').update(body).digest('hex');
      const args = [
        'scrape',
        '--root',
        ROOT,
        '--source',
        'logammulia',
        '--out',
        out,
        '--raw',
        file,
      ];
      expect(await main(args)).toBe(EXIT.USAGE);
      expect(await main([...args, '--raw-sha256', 'a'.repeat(64)])).toBe(EXIT.USAGE);
      expect(error.mock.calls.join('\n')).toContain('tidak cocok');
      expect(await main([...args, '--raw-sha256', sha])).toBe(EXIT.FAILED);
      const run = JSON.parse(await readFile(path.join(out, 'run.json'), 'utf8'));
      expect(run).toMatchObject({ status: 'failed', error_code: 'PARSE_ERROR' });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('plan mencetak slot dan sumber', async () => {
    const args = [
      '--workflow',
      'scrape-retail',
      '--event',
      'schedule',
      '--schedule',
      '20 12 * * *',
    ];
    expect(await main(['plan', '--root', ROOT, ...args])).toBe(EXIT.OK);
    expect(log.mock.calls.join('\n')).toContain('slot: primary');
  });

  it('--emulate: dispatch dari pemicu Cloudflare diperlakukan seperti cron itu (D-45)', async () => {
    const base = ['plan', '--root', ROOT, '--workflow', 'scrape-retail'];
    const dispatch = ['--event', 'workflow_dispatch', '--schedule', ''];
    expect(await main([...base, ...dispatch, '--emulate', '20 4 * * *'])).toBe(EXIT.OK);
    expect(log.mock.calls.join('\n')).toContain('slot: retry');
    expect(await main([...base, ...dispatch, '--emulate', '0 0 * * *'])).toBe(EXIT.USAGE);
    expect(error.mock.calls.join('\n')).toContain('tidak ada di SCHEDULES scrape-retail');
    expect(await main(['watchdog', '--root', ROOT, ...dispatch, '--emulate', '20 2 * * *'])).toBe(
      EXIT.USAGE,
    );
  });

  // Probe sungguhan memanggil jaringan; di sini hanya validasi argumen.
  it('probe memvalidasi --source dan --out', async () => {
    expect(await main(['probe', '--root', ROOT, '--source', 'tokopedia'])).toBe(EXIT.USAGE);
    expect(error.mock.calls.join('\n')).toContain('frankfurter');
    expect(await main(['probe', '--root', ROOT, '--source', 'xaus', '--out', 'rel/out'])).toBe(
      EXIT.USAGE,
    );
  });
});
