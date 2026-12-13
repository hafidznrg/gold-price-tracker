import {
  isCarryOver,
  jakartaDate,
  jakartaIso,
  type PriceRow,
  type RunRecord,
  type ScheduleWindow,
  type SourceStatusFile,
} from '@gold/schema';
import type { ProjectConfig } from '../config';
import { isExpectedDay } from './calendar';
import { doneToday, isMacroRunOf, succeededOn, targetDate } from './plan';

// D-44 — alarm "data hari ini belum masuk". Cron GitHub rutin terlambat berjam-jam (D-45),
// dan notify hanya berjalan bila scrape berjalan. Watchdog
// membaca data/meta/status.json lewat cron tersendiri dan melapor ke Telegram bila sumber yang
// diharapkan hari itu belum punya data.

export type WatchdogScope = 'day_midday' | 'all';

/** Jendela sumber ritel yang diperiksa per cakupan (selain `all`). */
const SCOPE_WINDOWS: Record<Exclude<WatchdogScope, 'all'>, readonly ScheduleWindow[]> = {
  day_midday: ['day', 'midday'],
};

/**
 * Cron watchdog → cakupan (D-46, D-67). Dua yang pertama hanya dipicu Cloudflare (tepat waktu); yang
 * terakhir ada di `on.schedule` `.github/workflows/watchdog.yml` sebagai cadangan bila Worker mati
 * total. Karena terlambat ±7 jam, ia tiba esok pagi dan tetap memeriksa tanggal cron-nya (D-27).
 */
export const WATCHDOG_SCHEDULES: Record<string, WatchdogScope> = {
  '20 10 * * *': 'day_midday', // Cloudflare 17.20 WIB, setelah retry 16.20 (sumber sore belum diperiksa)
  '20 16 * * *': 'all', // Cloudflare 23.20 WIB, setelah sapuan 19.20
  '15 16 * * *': 'all', // GitHub 23.15 WIB → tiba ±06 WIB esok
};

/** Cron watchdog yang terdaftar di `on.schedule` GitHub. */
export const GITHUB_WATCHDOG_SCHEDULES: readonly string[] = ['15 16 * * *'];

export interface Overdue {
  source: string;
  last_status: string | null;
  last_data_date: string | null;
  last_success_at: string | null;
}

export interface WatchdogResult {
  /** Tanggal WIB yang diperiksa. */
  date: string;
  scope: WatchdogScope;
  checked: string[];
  overdue: Overdue[];
}

/** Riwayat tersimpan, dipakai bila tanggal yang diperiksa sudah lewat (D-81). */
export interface WatchdogHistory {
  prices: readonly PriceRow[];
  runs: readonly RunRecord[];
}

/**
 * Data `date` ada di riwayat. `status.json` hanya menyimpan keadaan terakhir, jadi setelah run hari
 * berikutnya masuk ia tidak bisa lagi menjawab untuk tanggal kemarin. Aturannya sama dengan status:
 * ritel butuh harga tanggal itu yang bukan carry-over semua (D-66), makro butuh run sukses hari itu.
 */
function inHistory(
  source: ProjectConfig['sources'][number],
  date: string,
  { prices, runs }: WatchdogHistory,
): boolean {
  if (source.kind === 'macro') {
    return runs.some(
      (r) =>
        r.source === source.id &&
        (r.status === 'success' || r.status === 'partial') &&
        isMacroRunOf(r.finished_at, date),
    );
  }
  const rows = prices.filter((r) => r.source === source.id && r.date === date);
  const dated = rows.filter((r) => r.source_updated_at !== null);
  return rows.length > 0 && !(dated.length > 0 && dated.every((r) => isCarryOver(r)));
}

export function watchdog(input: {
  event: string;
  schedule: string;
  config: ProjectConfig;
  status: SourceStatusFile;
  history?: WatchdogHistory;
  now: Date;
}): WatchdogResult {
  const { config, status, history } = input;
  // Watchdog yang terlambat lewat tengah malam tetap memeriksa tanggal cron-nya (D-27).
  const date = targetDate(input.event, input.schedule, input.now);
  const past = date < jakartaDate(input.now);
  const scope: WatchdogScope =
    input.event === 'schedule' ? (WATCHDOG_SCHEDULES[input.schedule.trim()] ?? 'all') : 'all';

  const sources = config.sources.filter(
    (s) =>
      s.enabled &&
      isExpectedDay(s.update_calendar, date, config.holidays) &&
      // Sumber ritel yang `stale` bukan error (mis. lotusarchi selama observasi jam terbit, P6-09)
      // tidak ikut diperiksa: tanpa jam terbit yang pasti, alarm "belum masuk" hanya akan palsu.
      (s.kind === 'macro' || s.stale_is_error_on_expected_day) &&
      (scope === 'all' ||
        (s.workflow === 'scrape-retail' && SCOPE_WINDOWS[scope].includes(s.schedule_window))),
  );
  const overdue: Overdue[] = [];
  for (const s of sources) {
    const entry = status[s.id];
    // Ritel: harus ada data bertanggal hari itu. Makro: cukup run sukses hari itu, karena xaus
    // mencatat penutupan hari bursa sebelumnya.
    const ok = s.kind === 'macro' ? succeededOn(entry, date) : doneToday(entry, date);
    if (ok || (past && history !== undefined && inHistory(s, date, history))) continue;
    overdue.push({
      source: s.id,
      last_status: entry?.last_status ?? null,
      last_data_date: entry?.last_data_date ?? null,
      last_success_at: entry?.last_success_at ?? null,
    });
  }
  return { date, scope, checked: sources.map((s) => s.id), overdue };
}

const wibTime = (iso: string) => jakartaIso(new Date(iso)).slice(0, 16).replace('T', ' ');

/** Pesan Telegram (teks polos); null bila tidak ada yang terlambat. */
export function formatWatchdog(r: WatchdogResult, actionsUrl: string): string | null {
  if (r.overdue.length === 0) return null;
  const lines = r.overdue.map((o) => {
    const last = o.last_success_at
      ? `sukses terakhir ${wibTime(o.last_success_at)} WIB`
      : 'belum pernah sukses';
    return `• ${o.source}: data terakhir ${o.last_data_date ?? '—'}, status ${o.last_status ?? '—'}, ${last}`;
  });
  return [
    `⏰ watchdog — data ${r.date} belum masuk (${r.overdue.length} dari ${r.checked.length} sumber)`,
    ...lines,
    '',
    'Kemungkinan cron GitHub terlambat/terlewat atau scrape gagal. Picu manual:',
    'gh workflow run scrape-retail.yml   ·   gh workflow run scrape-macro.yml',
    actionsUrl,
  ]
    .join('\n')
    .trim();
}
