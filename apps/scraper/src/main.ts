import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs, type ParseArgsConfig } from 'node:util';
import {
  addDaysIso,
  isIsoDate,
  jakartaDate,
  Origin,
  PriceSource,
  ScraperId,
  Slot,
  utcIso,
  Workflow,
  type Trigger,
} from '@gold/schema';
import { loadConfig, loadStatus } from './config';
import { merge, type MergeSummary } from './pipeline/merge';
import {
  deliver,
  formatSummary,
  githubIssueClient,
  planNotifications,
  telegramSender,
} from './pipeline/notify';
import { backfill, describeBackfill } from './pipeline/backfill';
import { plan, PlanError, SCHEDULES } from './pipeline/plan';
import {
  decideQuarantine,
  parseQuarantinePath,
  pendingFiles,
  QuarantineError,
  resolveQuarantineIssue,
} from './pipeline/quarantine';
import { describeRun, scrape } from './pipeline/scrape';
import { formatWatchdog, watchdog, WATCHDOG_SCHEDULES } from './pipeline/watchdog';
import { readMacro, readPrices, readRuns, sha256 } from './pipeline/store';
import { getScraper } from './sources';
import type { SourceScraper } from './sources/types';
import { DEFAULT_USER_AGENT } from './probe/http';
import { downloadGaleri24History } from './backfill/galeri24-download';
import { BACKFILL_JOB_IDS, BACKFILL_TASKS, getBackfillJob } from './backfill';
import { formatReport, runProbe, writeStepSummary } from './probe/run';
import { PROBE_TARGETS } from './probe/targets';

// TECH-SPEC §10. Kode keluar (WORKFLOWS §2.3): 0 sukses · 1 gagal · 3 stale di hari diharapkan.
// Kode 2 dipakai untuk kesalahan pemakaian dan perintah yang belum diimplementasikan.

export const EXIT = { OK: 0, FAILED: 1, USAGE: 2, STALE: 3 } as const;

class UsageError extends Error {}

type Options = NonNullable<ParseArgsConfig['options']>;

interface Command {
  summary: string;
  options: Options;
  /** Tugas rencana yang mengimplementasikan perintah ini. */
  task: string;
  run?: (values: Record<string, unknown>) => Promise<number>;
}

const root = { type: 'string' } as const;

const COMMANDS: Record<string, Command> = {
  plan: {
    summary: 'Pilih sumber yang perlu dijalankan dan tulis matrix ke $GITHUB_OUTPUT',
    task: 'P1-08',
    options: {
      root,
      workflow: { type: 'string' },
      event: { type: 'string' },
      schedule: { type: 'string' },
      sources: { type: 'string' },
      force: { type: 'string' },
      /** Cron terdaftar yang ditiru oleh run dispatch (pemicu Cloudflare, D-45). */
      emulate: { type: 'string' },
    },
    run: async (values) => {
      const rootDir = requireRoot(values);
      const workflow = parseEnum(Workflow, values.workflow, '--workflow');
      const { event, schedule } = emulated(
        values,
        Object.keys(SCHEDULES[workflow] ?? {}),
        `SCHEDULES ${workflow}`,
      );
      const [config, status] = await Promise.all([loadConfig(rootDir), loadStatus(rootDir)]);
      const monthlyGold =
        workflow === 'scrape-macro'
          ? (await readMacro(rootDir, 'xau_usd_oz'))
              .filter((r) => r.frequency === 'M')
              .map((r) => r.date)
          : [];
      let result;
      try {
        result = plan({
          workflow,
          event,
          schedule,
          sources: str(values.sources),
          force: str(values.force) === 'true',
          monthlyGold,
          config,
          status,
          now: new Date(),
        });
      } catch (err) {
        if (err instanceof PlanError) throw new UsageError(err.message);
        throw err;
      }
      console.log(
        [
          `slot: ${result.slot} · tanggal sasaran: ${result.date}`,
          `sumber: ${result.sources.join(', ') || '(tidak ada)'}`,
          ...result.skipped.map((s) => `lewati ${s.source}: ${s.reason}`),
        ].join('\n'),
      );
      await setOutputs({
        matrix: JSON.stringify(result.matrix),
        sources: result.sources.join(','),
        slot: result.slot,
        date: result.date,
        has_work: String(result.has_work),
      });
      return EXIT.OK;
    },
  },
  scrape: {
    summary: 'Fetch → parse → validasi satu sumber, tulis artifact ke --out',
    task: 'P1-03',
    options: {
      root,
      source: { type: 'string' },
      slot: { type: 'string' },
      out: { type: 'string' },
      date: { type: 'string' },
      /** `true` = percobaan awal (D-67): `stale` tidak memicu alarm. */
      early: { type: 'string' },
      /** Isi raw dari file, tanpa fetch: halaman dibaca orang/Claude di browser biasa (D-82). */
      raw: { type: 'string' },
      /** Wajib bersama --raw: SHA-256 isi yang dihitung di halaman, agar salinan pasti utuh. */
      'raw-sha256': { type: 'string' },
    },
    run: async (values) => {
      const rootDir = requireRoot(values);
      const source = parseEnum(ScraperId, values.source, '--source');
      const scraper = values.raw === undefined ? undefined : await rawFileScraper(source, values);
      const run = await scrape({
        root: rootDir,
        source,
        slot: values.slot === undefined ? 'manual' : parseEnum(Slot, values.slot, '--slot'),
        trigger: triggerFromEnv(),
        out: requireAbsolute(values.out, '--out'),
        runId: runIdFromEnv(),
        userAgent: process.env.SCRAPER_USER_AGENT || DEFAULT_USER_AGENT,
        date: targetDateOption(values.date),
        early: str(values.early) === 'true',
        scraper,
      });
      console.log(describeRun(run));
      return run.exit_code;
    },
  },
  merge: {
    summary: 'Upsert hasil scrape ke data/ dan tulis summary.json',
    task: 'P1-02',
    options: {
      root,
      in: { type: 'string' },
      expected: { type: 'string' },
      summary: { type: 'string' },
      origin: { type: 'string' },
      'dry-run': { type: 'string' },
      date: { type: 'string' },
    },
    run: async (values) => {
      const rootDir = requireRoot(values);
      const expected = str(values.expected)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => parseEnum(ScraperId, s, '--expected'));
      const workflow = Workflow.safeParse(process.env.GITHUB_WORKFLOW);
      const summary = await merge({
        root: rootDir,
        inDir: requireAbsolute(values.in, '--in'),
        expected,
        runId: runIdFromEnv(),
        origin:
          values.origin === undefined ? 'scrape' : parseEnum(Origin, values.origin, '--origin'),
        dryRun: str(values['dry-run']) === 'true',
        date: targetDateOption(values.date),
        fallback: {
          workflow: workflow.success ? workflow.data : 'scrape-retail',
          trigger: triggerFromEnv(),
        },
      });
      if (values.summary !== undefined) {
        const file = requireAbsolute(values.summary, '--summary');
        await mkdir(path.dirname(file), { recursive: true });
        await writeFile(file, JSON.stringify(summary, null, 2) + '\n');
      }
      console.log(summary.commit_message);
      for (const p of summary.changed_paths)
        console.log(`  ${summary.dry_run ? '(dry) ' : ''}${p}`);
      await setOutputs({ commit_message: summary.commit_message });
      return EXIT.OK;
    },
  },
  watchdog: {
    summary: 'Alarm Telegram bila data hari ini belum masuk (D-44)',
    task: 'D-44',
    options: {
      root,
      event: { type: 'string' },
      schedule: { type: 'string' },
      'actions-url': { type: 'string' },
      emulate: { type: 'string' },
    },
    run: async (values) => {
      const rootDir = requireRoot(values);
      const [config, status] = await Promise.all([loadConfig(rootDir), loadStatus(rootDir)]);
      const { event, schedule } = emulated(
        values,
        Object.keys(WATCHDOG_SCHEDULES),
        'WATCHDOG_SCHEDULES',
      );
      const retail = config.sources.filter((s) => s.enabled && s.kind !== 'macro');
      const [runs, ...prices] = await Promise.all([
        readRuns(rootDir),
        ...retail.map((s) => readPrices(rootDir, PriceSource.parse(s.id))),
      ]);
      const result = watchdog({
        event,
        schedule,
        config,
        status,
        history: { runs, prices: prices.flat() },
        now: new Date(),
      });
      const text = formatWatchdog(result, str(values['actions-url']));
      const report =
        text ??
        `watchdog ${result.date} (${result.scope}): semua sumber sudah masuk — ${result.checked.join(', ') || '(tidak ada yang diharapkan)'}`;
      console.log(report);
      if (process.env.GITHUB_STEP_SUMMARY) {
        await appendFile(process.env.GITHUB_STEP_SUMMARY, ['```', report, '```', ''].join('\n'));
      }
      if (!text) return EXIT.OK;
      const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
      if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
        // Tanpa Telegram, run merah adalah satu-satunya tanda (email GitHub).
        console.log(
          '::error::Data belum masuk dan TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID tidak tersedia',
        );
        return EXIT.FAILED;
      }
      try {
        await telegramSender(TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID)(text);
        console.log('Telegram terkirim');
      } catch (err) {
        console.log(`::error::Telegram: ${(err as Error).message}`);
        return EXIT.FAILED;
      }
      return EXIT.OK;
    },
  },
  notify: {
    summary: 'Ringkasan run ke step summary, Telegram, dan Issue per sumber (WORKFLOWS §4)',
    task: 'P1-05',
    options: {
      summary: { type: 'string' },
      'merge-result': { type: 'string' },
      'run-url': { type: 'string' },
      /** `false` = hanya step summary (backfill: tanpa Telegram/Issue sumber harian). */
      deliver: { type: 'string' },
      /** Judul pesan Telegram (`scrape-retail` · `scrape-macro`). */
      workflow: { type: 'string' },
    },
    run: async (values) => {
      let summary: MergeSummary | null = null;
      if (values.summary !== undefined) {
        try {
          summary = JSON.parse(
            await readFile(requireAbsolute(values.summary, '--summary'), 'utf8'),
          ) as MergeSummary;
        } catch (err) {
          if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
        }
      }
      const mergeResult = str(values['merge-result']) || 'success';
      const runUrl = str(values['run-url']);
      const text = formatSummary(summary, mergeResult, runUrl);
      console.log(text);
      if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, text);
      if (str(values.deliver) === 'false') return EXIT.OK;

      const { GH_TOKEN, GITHUB_REPOSITORY, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env;
      const errors = await deliver(planNotifications(summary, mergeResult, runUrl), runUrl, {
        issues:
          GH_TOKEN && GITHUB_REPOSITORY ? githubIssueClient(GITHUB_REPOSITORY, GH_TOKEN) : null,
        telegram:
          TELEGRAM_BOT_TOKEN && TELEGRAM_CHAT_ID
            ? telegramSender(TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID)
            : null,
        now: new Date(),
        log: (msg) => console.log(msg),
        workflow:
          values.workflow === undefined
            ? undefined
            : parseEnum(Workflow, values.workflow, '--workflow'),
      });
      // Notifikasi yang gagal terkirim harus terlihat sebagai job merah.
      return errors > 0 ? EXIT.FAILED : EXIT.OK;
    },
  },
  backfill: {
    summary: 'Histori satu job (WORKFLOWS §3.4) ke artifact --out untuk merge --origin backfill',
    task: 'P1-13',
    options: {
      root,
      job: { type: 'string' },
      from: { type: 'string' },
      to: { type: 'string' },
      out: { type: 'string' },
      input: { type: 'string' },
    },
    run: async (values) => {
      const rootDir = requireRoot(values);
      const id = BACKFILL_JOB_IDS.find((j) => j === values.job);
      if (!id) throw new UsageError(`--job wajib salah satu dari: ${BACKFILL_JOB_IDS.join(', ')}`);
      const from = str(values.from) || undefined;
      const to = str(values.to) || undefined;
      for (const [flag, v] of [
        ['--from', from],
        ['--to', to],
      ] as const) {
        if (v !== undefined && !isIsoDate(v))
          throw new UsageError(`${flag} harus YYYY-MM-DD: ${v}`);
      }
      if (from && to && from > to) throw new UsageError(`--from ${from} setelah --to ${to}`);
      const job = getBackfillJob(id);
      if (!job) {
        console.error(`job backfill ${id} belum diimplementasikan (${BACKFILL_TASKS[id]}).`);
        return EXIT.USAGE;
      }
      const run = await backfill({
        root: rootDir,
        job,
        out: requireAbsolute(values.out, '--out'),
        runId: runIdFromEnv(),
        userAgent: process.env.SCRAPER_USER_AGENT || DEFAULT_USER_AGENT,
        from,
        to,
        input: values.input === undefined ? undefined : requireAbsolute(values.input, '--input'),
      });
      console.log(describeBackfill(run, from, to));
      return run.exit_code;
    },
  },
  'galeri24-download': {
    summary: 'Unduh histori Galeri24 (vendor di tabel Prinsip) ke folder lokal --out (P6-11)',
    task: 'P6-11',
    options: {
      out: { type: 'string' },
      take: { type: 'string' },
      'pause-ms': { type: 'string' },
      'max-pages': { type: 'string' },
    },
    run: async (values) => {
      const intOption = (v: unknown, flag: string, fallback: number, min: number): number => {
        if (v === undefined) return fallback;
        const n = Number(v);
        if (!Number.isInteger(n) || n < min) {
          throw new UsageError(`${flag} harus integer ≥ ${min}: ${str(v)}`);
        }
        return n;
      };
      const { manifest, warnings } = await downloadGaleri24History({
        out: requireAbsolute(values.out, '--out'),
        take: intOption(values.take, '--take', 10_000, 1),
        pauseMs: intOption(values['pause-ms'], '--pause-ms', 5_000, 0),
        maxPages: intOption(values['max-pages'], '--max-pages', 40, 1),
        userAgent: process.env.SCRAPER_USER_AGENT || DEFAULT_USER_AGENT,
        log: (msg) => console.log(msg),
      });
      console.log(
        `selesai: ${manifest.pages} halaman, ${manifest.kept_rows} entri vendor Prinsip, count ${manifest.count_first} → ${manifest.count_last}`,
      );
      for (const w of warnings) console.warn(`PERINGATAN: ${w}`);
      return EXIT.OK;
    },
  },
  quarantine: {
    summary: 'Putuskan batch karantina: --phase apply (data/) lalu --phase issue (setelah push)',
    task: 'P1-12',
    options: {
      root,
      path: { type: 'string' },
      decision: { type: 'string' },
      note: { type: 'string' },
      phase: { type: 'string' },
      'run-url': { type: 'string' },
    },
    run: async (values) => {
      const rootDir = requireRoot(values);
      const decision = str(values.decision);
      if (decision !== 'approve' && decision !== 'reject') {
        throw new UsageError(`--decision wajib approve atau reject: ${decision}`);
      }
      const decidedBy = process.env.GITHUB_ACTOR || 'local';
      const note = str(values.note) || undefined;
      const phase = str(values.phase) || 'apply';
      let target;
      try {
        target = parseQuarantinePath(str(values.path));
      } catch (err) {
        if (err instanceof QuarantineError) throw new UsageError(err.message);
        throw err;
      }

      if (phase === 'issue') {
        const { GH_TOKEN, GITHUB_REPOSITORY } = process.env;
        if (!GH_TOKEN || !GITHUB_REPOSITORY) {
          console.log('Issue dilewati: GH_TOKEN/GITHUB_REPOSITORY tidak tersedia');
          return EXIT.OK;
        }
        const outcome = await resolveQuarantineIssue(
          githubIssueClient(GITHUB_REPOSITORY, GH_TOKEN),
          {
            ...target,
            decision,
            decidedBy,
            note,
            remaining: (await pendingFiles(rootDir, target.source)).length,
            runUrl: str(values['run-url']),
          },
        );
        console.log(`Issue quarantine ${target.source}: ${outcome}`);
        return EXIT.OK;
      }
      if (phase !== 'apply') throw new UsageError(`--phase wajib apply atau issue: ${phase}`);

      try {
        const result = await decideQuarantine({
          root: rootDir,
          path: str(values.path),
          decision,
          decidedBy,
          note,
          runId: runIdFromEnv(),
        });
        console.log(
          [
            result.commit_message,
            `  → ${result.resolved_path}`,
            decision === 'approve'
              ? `  ${result.rows_inserted} insert, ${result.rows_updated} update, ${result.rows_unchanged} sama, ${result.revisions} revisi`
              : '  baris tidak ditulis',
            `  pending tersisa untuk ${result.source}: ${result.remaining}`,
          ].join('\n'),
        );
        await setOutputs({ commit_message: result.commit_message });
        return EXIT.OK;
      } catch (err) {
        if (err instanceof QuarantineError) {
          console.error(err.message);
          return EXIT.FAILED;
        }
        throw err;
      }
    },
  },
  probe: {
    summary:
      'Fetch + cek bentuk respons satu sumber; raw + report.json ke --out, tanpa menulis data/',
    task: 'P0-11',
    options: { root, source: { type: 'string' }, out: { type: 'string' } },
    run: async (values) => {
      const rootDir = requireRoot(values);
      const target = PROBE_TARGETS.find((t) => t === values.source);
      if (!target) {
        throw new UsageError(`--source wajib salah satu dari: ${PROBE_TARGETS.join(', ')}`);
      }
      const out = values.out;
      if (out !== undefined && (typeof out !== 'string' || !path.isAbsolute(out))) {
        throw new UsageError(`--out harus path absolut: ${String(out)}`);
      }
      await loadConfig(rootDir); // config rusak = gagal lebih awal, sama seperti scrape
      const report = await runProbe(target, {
        out,
        userAgent: process.env.SCRAPER_USER_AGENT,
      });
      console.log(formatReport(report));
      await writeStepSummary(report);
      return report.ok ? EXIT.OK : EXIT.FAILED;
    },
  },
  check: {
    summary: 'Validasi config/ dan data/meta/status.json',
    task: 'P0-05',
    options: { root },
    run: async (values) => {
      const rootDir = requireRoot(values);
      const [config, status] = await Promise.all([loadConfig(rootDir), loadStatus(rootDir)]);
      console.log(
        [
          `sources:      ${config.sources.length} (${config.sources.filter((s) => s.enabled).length} aktif)`,
          `macro_series: ${config.macroSeries.length}`,
          `catalog:      ${config.catalog.length} gramasi`,
          `holidays:     ${config.holidays.length}`,
          `events:       ${config.events.length}`,
          `status.json:  ${Object.keys(status).length} sumber`,
        ].join('\n'),
      );
      return EXIT.OK;
    },
  },
};

function requireRoot(values: Record<string, unknown>): string {
  const value = values.root;
  if (typeof value !== 'string' || value === '') throw new UsageError('--root wajib diisi');
  // `pnpm --filter` menjalankan dari folder paket, jadi path relatif mudah salah (WORKFLOWS §3.2).
  if (!path.isAbsolute(value)) throw new UsageError(`--root harus path absolut: ${value}`);
  return value;
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** Modul sumber dengan `fetchRaw` diganti isi file `--raw` (JSON); parse dan validasi tetap (D-82). */
async function rawFileScraper(
  source: ScraperId,
  values: Record<string, unknown>,
): Promise<SourceScraper> {
  const base = getScraper(source);
  if (!base) throw new UsageError(`modul scraper ${source} belum diimplementasikan`);
  const body = (await readFile(requireAbsolute(values.raw, '--raw'), 'utf8')).trim();
  const expected = str(values['raw-sha256']).toLowerCase();
  const actual = sha256(Buffer.from(body, 'utf8'));
  if (actual !== expected) {
    throw new UsageError(`--raw-sha256 tidak cocok: isi file ${actual}, diharapkan ${expected}`);
  }
  return {
    ...base,
    fetchRaw: async () => ({ body, contentType: 'application/json', fetchedAt: utcIso() }),
  };
}

/**
 * `--event`/`--schedule`, atau cron tiruan dari `--emulate` (D-45): run dispatch dari pemicu
 * Cloudflare diperlakukan persis seperti run terjadwal cron itu. Hanya cron terdaftar yang diterima.
 */
function emulated(
  values: Record<string, unknown>,
  registered: readonly string[],
  table: string,
): { event: string; schedule: string } {
  const emulate = str(values.emulate).trim();
  if (emulate === '') return { event: str(values.event), schedule: str(values.schedule) };
  if (!registered.includes(emulate)) {
    throw new UsageError(`--emulate "${emulate}" tidak ada di ${table}: ${registered.join(' · ')}`);
  }
  return { event: 'schedule', schedule: emulate };
}

/**
 * `--date` dari `plan` (D-27): kosong = tanggal sekarang. Hanya hari ini atau kemarin (WIB)
 * yang diterima, karena keterlambatan cron tidak pernah melewati satu hari.
 */
function targetDateOption(value: unknown, now = new Date()): string | undefined {
  const v = str(value);
  if (v === '') return undefined;
  const today = jakartaDate(now);
  if (!isIsoDate(v) || (v !== today && v !== addDaysIso(today, -1))) {
    throw new UsageError(`--date harus hari ini atau kemarin (WIB): ${v}`);
  }
  return v;
}

function requireAbsolute(value: unknown, flag: string): string {
  if (typeof value !== 'string' || value === '') throw new UsageError(`${flag} wajib diisi`);
  if (!path.isAbsolute(value)) throw new UsageError(`${flag} harus path absolut: ${value}`);
  return value;
}

function parseEnum<T extends string>(
  schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } },
  value: unknown,
  flag: string,
): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new UsageError(`${flag} tidak valid: ${String(value)}`);
  return result.data;
}

/** `${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}` dari env `RUN_ID`; run lokal diberi `local-…`. */
function runIdFromEnv(): string {
  return process.env.RUN_ID || `local-${new Date().toISOString().replace(/\D/g, '').slice(0, 14)}`;
}

function triggerFromEnv(): Trigger {
  return process.env.GITHUB_EVENT_NAME === 'schedule' ? 'schedule' : 'workflow_dispatch';
}

/** Tulis output step GitHub Actions (nilai satu baris); tanpa `GITHUB_OUTPUT` tidak melakukan apa-apa. */
async function setOutputs(outputs: Record<string, string>): Promise<void> {
  const file = process.env.GITHUB_OUTPUT;
  if (!file) return;
  const lines = Object.entries(outputs).map(([k, v]) => {
    if (v.includes('\n')) throw new Error(`output ${k} tidak boleh multi-baris`);
    return `${k}=${v}\n`;
  });
  await appendFile(file, lines.join(''));
}

function usage(): string {
  const width = Math.max(...Object.keys(COMMANDS).map((c) => c.length));
  return [
    'Pemakaian: pnpm --filter scraper start <perintah> --root "$PWD" [opsi]',
    '',
    ...Object.entries(COMMANDS).map(([name, c]) => `  ${name.padEnd(width)}  ${c.summary}`),
  ].join('\n');
}

export async function main(argv: string[]): Promise<number> {
  const [name, ...rest] = argv;
  if (!name || name === '--help' || name === '-h') {
    console.log(usage());
    return name ? EXIT.OK : EXIT.USAGE;
  }
  const command = COMMANDS[name];
  if (!command) {
    console.error(`Perintah tidak dikenal: ${name}\n\n${usage()}`);
    return EXIT.USAGE;
  }
  try {
    const { values } = parseArgs({ args: rest, options: command.options, strict: true });
    if (!command.run) {
      requireRoot(values);
      console.error(`${name} belum diimplementasikan (${command.task}).`);
      return EXIT.USAGE;
    }
    return await command.run(values);
  } catch (err) {
    if (
      err instanceof UsageError ||
      (err as { code?: string }).code?.startsWith('ERR_PARSE_ARGS')
    ) {
      console.error(`${(err as Error).message}\n\n${usage()}`);
      return EXIT.USAGE;
    }
    console.error(err instanceof Error ? (err.stack ?? err.message) : err);
    return EXIT.FAILED;
  }
}
