# Spesifikasi Teknis — Platform Harga Emas Historis

Pendamping [PRD.md](./PRD.md). Dokumen ini menjelaskan **bagaimana** sistem dibangun: arsitektur, struktur repo, spesifikasi tiap scraper, aturan validasi, build web, dan konvensi. Detail skema, ERD, dan aturan tulis ada di [DATA-MODEL.md](./DATA-MODEL.md); detail workflow dan deploy ada di [WORKFLOWS.md](./WORKFLOWS.md).

---

## 1. Arsitektur

```mermaid
flowchart TB
  subgraph SRC[Sumber]
    LM[logammulia.com<br/>Antam · endpoint JSON]
    PG[pegadaian.co.id<br/>Antam, UBS, Galeri24 · API]
    UBS[ubslifestyle.com<br/>UBS · tabel HTML]
    MAC[xaus · JISDOR · ECB · World Bank<br/>XAU/USD, USD/IDR]
  end

  subgraph GHA[GitHub Actions]
    S1[1. Scrape per sumber<br/>job matrix, terisolasi]
    S2[2. Parse + validasi<br/>zod + aturan kualitas]
    S3[3. Merge + commit<br/>upsert CSV, satu commit]
    NT[Notifikasi<br/>Telegram + Issue]
  end

  REPO[(GitHub repo · main<br/>data/prices · data/macro · data/raw)]
  VER[Vercel<br/>build-data: CSV → JSON<br/>Next.js statis]
  USER[Pengguna]

  LM & PG & UBS & MAC --> S1 --> S2
  S2 -- lolos --> S3 --> REPO
  S2 -- gagal --> NT
  REPO -- push memicu deploy --> VER --> USER
```

Prinsip:

1. **Simpan mentah, olah belakangan.** Fragmen mentah disimpan agar data bisa di-parse ulang.
2. **Idempoten.** Upsert berdasarkan kunci unik.
3. **Gagal dengan keras.** Exit code non-nol; tidak ada penulisan data bila validasi gagal.
4. **Skema dulu.** Satu skema `zod` dipakai scraper dan web.
5. **Statis sebisa mungkin.** Komputasi turunan saat build atau di browser.

## 2. Stack

| Lapisan | Pilihan |
| --- | --- |
| Monorepo | pnpm workspaces |
| Bahasa | TypeScript (strict) dari ujung ke ujung |
| Runtime scraper | Node.js 22 + `tsx` |
| HTTP + parsing | `fetch` bawaan + `cheerio` |
| Browser headless | Playwright + `playwright-extra` + `puppeteer-extra-plugin-stealth` |
| Validasi | `zod` |
| CSV | `csv-parse` / `csv-stringify` |
| Tanggal | `date-fns` + `date-fns-tz` (zona `Asia/Jakarta` eksplisit) |
| XLSX (World Bank, ekspor JISDOR) | `xlsx` (SheetJS 0.20.3 dari CDN resmi, D-21) |
| Scheduler | GitHub Actions |
| Web | Next.js (App Router), static export / SSG |
| Grafik | Apache ECharts via `echarts-for-react` |
| UI | Tailwind CSS + shadcn/ui |
| State URL | `nuqs` |
| Uji | Vitest (+ Playwright Test untuk smoke test web) |
| Lint/format | ESLint + Prettier (atau Biome) |
| Hosting | Vercel (Hobby) |
| Notifikasi | Bot Telegram + GitHub Issues |

## 3. Struktur repository

```
gold-price-tracker/
  .github/
    actions/setup/action.yml   # node + pnpm + install
    workflows/                 # ci, probe, scrape-retail, scrape-macro, backfill, quarantine, freshness
  config/                      # ditulis manusia (PR)
    sources.yml                # sumber, kalender update, seri makro
    catalog.yml                # gramasi valid per sumber × brand × produk
    holidays.yml               # libur nasional per tahun
    events.yml                 # anotasi peristiwa untuk grafik
  data/                        # ditulis bot
    prices/{source}/{yyyy}.csv
    macro/{series}.csv
    macro/spot.json
    raw/{source}/{yyyy-mm}/{yyyy-mm-dd}T{HHMMSS}Z-{sha8}.{html|json}.gz
    quarantine/{source}/…json
    meta/status.json
    meta/runs/{yyyy}.jsonl
    meta/revisions/{yyyy}.jsonl
  packages/
    schema/                    # zod schema, enum, normalisasi, derive.ts, SCHEMA_VERSION
  apps/
    scraper/
      src/sources/             # ubslifestyle, pegadaian, logammulia, xaus, jisdor, worldbank
      src/backfill/            # worldbank, xaus, ecb, jisdor, annual-fx, ubs-history
      src/pipeline/            # plan, validate, merge, quarantine, notify, freshness
      src/cli.ts               # plan | scrape | merge | backfill | quarantine | reparse | probe | notify | freshness
      test/fixtures/{source}/
    web/
      scripts/build-data.ts    # CSV → public/data/*.json
      app/                     # /, /explorer, /spread, /bandingkan, /kalkulator, /kelipatan, /data, /kualitas
  plan/                        # dokumen perencanaan
  .gitattributes  .gitignore  .nvmrc  package.json  pnpm-workspace.yaml
```

Kontrak setiap modul sumber:

```ts
export interface SourceScraper<Row> {
  id: SourceId;                                     // 'ubslifestyle' | 'pegadaian' | 'logammulia' | 'xaus' | 'jisdor' | 'worldbank'
  kind: 'prices' | 'macro';
  parserVersion: string;                            // dicatat di RUN dan RAW_SNAPSHOT
  fetchRaw(ctx: FetchContext): Promise<RawPayload>; // { body, contentType, fetchedAt }
  parse(raw: RawPayload): ParseResult<Row>;         // fungsi murni: { rows, dataDate, sourceUpdatedAt }
}
```

Hasil scrape mengikuti kontrak artifact di [WORKFLOWS.md §2.1](./WORKFLOWS.md#21-kontrak-antar-job).

## 4. Model data

Ringkasan; definisi lengkap, ERD, kamus data, format CSV, aturan merge, dan aturan *as-of join* ada di [DATA-MODEL.md](./DATA-MODEL.md).

| Entitas | File | Kunci utama |
| --- | --- | --- |
| `PRICE_OBSERVATION` | `data/prices/{source}/{yyyy}.csv` | `date, source, brand, product, variant, weight_g, location` |
| `MACRO_OBSERVATION` | `data/macro/{series}.csv` | `date, series, frequency` |
| `SPOT_SNAPSHOT` | `data/macro/spot.json` | — (satu snapshot, ditimpa) |
| `RUN` | `data/meta/runs/{yyyy}.jsonl` | `run_id, source` |
| `SOURCE_STATUS` | `data/meta/status.json` | `source_id` |
| `REVISION` | `data/meta/revisions/{yyyy}.jsonl` | — (log tambah-saja) |
| `QUARANTINE_BATCH` | `data/quarantine/{source}/{date}-{run_id}.json` | path |
| `RAW_SNAPSHOT` | `data/raw/{source}/{yyyy-mm}/…gz` | path (berisi sha256) |
| `SOURCE`, `MACRO_SERIES` | `config/sources.yml` | `id` |
| `CATALOG_ITEM` | `config/catalog.yml` | `source, brand, product, weight_g` |
| `HOLIDAY`, `EVENT` | `config/holidays.yml`, `config/events.yml` | `date` |

Tiga aturan yang paling menentukan perilaku pipeline:

1. **Upsert berbasis nilai.** Baris yang nilainya tidak berubah tidak disentuh sama sekali (termasuk `scraped_at`), sehingga run berulang tidak menghasilkan diff. Nilai yang berubah ditulis dan dicatat di `REVISION`.
2. **Ketiadaan ≠ penghapusan.** Scraper tidak pernah menghapus baris.
3. **Atomik per sumber, karantina per baris.** Pelanggaran tingkat run menggagalkan seluruh sumber; pelanggaran tingkat baris hanya menahan baris itu.

## 5. Spesifikasi scraper per sumber

### 5.1 UBS Lifestyle (`ubslifestyle.ts`)

Hasil riset P0-07 (25 Okt 2026, fixture di `apps/scraper/test/fixtures/ubslifestyle/`):

- **Akses:** `GET https://ubslifestyle.com/harga-buyback-hari-ini/` → 200, HTML WordPress di belakang Cloudflare tanpa tantangan JS; `curl` biasa dengan User-Agent proyek cukup (`fetch_method: http`). Halaman di-cache server (`x-fastcgi-cache: HIT`) dan cache-nya bisa tertinggal berjam-jam dari grafik; scraper menambah query unik `?nc={epoch ms}` agar `BYPASS` (D-49).
- **Struktur tabel:** di dalam `div.table-product-wrapper` ada `table[data-hide="beli"]`. Baris header `<th colspan="2">Tahun 2026</th>` → `variant`; baris kedua berlabel `Pecahan | Harga Beli | Harga Jual (Buyback)`; lalu satu `<tr>` per pecahan: sel 1 `0.05 Gram` (label dibungkus `div`), sel 2 "Harga Beli" → `sell_price`, sel 3 "Harga Jual (Buyback)" → `buyback_price`. Per 25 Okt 2026 hanya **satu** tabel tahun produksi (2026) yang tampil; parser tetap mengiterasi setiap tabel/blok berlabel "Tahun YYYY" (D-08). CSS `data-hide="beli"` menyembunyikan kolom Harga Beli di layar, tetapi nilainya ada di HTML.
- **Pecahan:** 13 — 0,05 · 0,1 · 0,25 · 0,5 · 1 · 2 · 3 · 4 · 5 · 10 · 25 · 50 · 100 g (= `config/catalog.yml`). Label memakai titik desimal (`0.05 Gram`).
- **Blok "Updated" tidak bisa dipakai sebagai waktu update harga:** tanggal (`25 October 2026`) dicetak server saat halaman di-cache, dan jam (`#clock`) ditimpa JavaScript `updateClock()` dengan jam peramban. Pada fixture hari Minggu, tanggal halaman = hari ini padahal harga = data Sabtu. Karena itu `source_updated_at` = `null` dan aturan V-06 tidak bisa memakai tanggal halaman (D-19).
- **Endpoint grafik (jawaban Q-2):** `POST /wp-admin/admin-ajax.php`, body `action=get_harga_emas_hari_ini&path=ajax/chart_interval/GOLD/{hari}`, header `X-Requested-With: XMLHttpRequest`. Respons `[{"name":"GOLD","data":[[ts_ms, a, a, a, b], …],"source":"local"}]`, `ts` = 00:00 UTC tanggal harga (ambil `YYYY-MM-DD` dari UTC, jangan dikonversi). `a` = **buyback 1 g** (cocok dengan tabel); `b` selalu 4.000–15.000 lebih rendah, artinya belum diketahui. Varian `chart_interval_jual` mengembalikan data yang identik (tombol Harga Beli/Jual di halaman tidak mengubah seri); `chart_range/...` selalu `data: []`. Histori terpanjang = 543 titik, **20 Nov 2023 → kini**, berapa pun `{hari}`, dengan celah (terpanjang 79 hari, Jun–Sep 2025).
- **Kalender update (bahan Q-6):** dari histori grafik, data ada Senin–Sabtu (Sabtu ada setiap minggu dalam 8 minggu terakhir), hampir tidak pernah Minggu; sebagian libur nasional tetap update (mis. 17 Agu, 1 Mei), sebagian tidak (1 Jan, Imlek, Nyepi, Idulfitri, Iduladha).
- **Tanggal data & stale (D-19):** scraper memanggil `chart_interval/GOLD/7` setelah halaman (jeda 5 detik). `data_date` = tanggal titik terakhir grafik bila nilai `a`-nya sama dengan buyback 1 g tabel tahun berjalan; bila tidak sama, run berstatus `stale` (situs sedang di tengah pembaruan atau cache belum segar). `stale` dianggap kegagalan hanya pada hari yang diharapkan menurut `update_calendar`; tanggal data < tanggal berjalan pada hari yang diharapkan juga `stale`.
- **Normalisasi:** `Rp1.403.300` → `1403300`; `0.05 Gram` / `0,5 Gram` → `0.05` / `0.5`. Sel tanpa angka (mis. `-`) → `null`.
- **Validasi khusus:** ≥ 13 pecahan untuk tahun berjalan (V-04).
- **Backfill (FR-08, P1-09):** layak hanya untuk **buyback 1 g** sejak Nov 2023 (`sell_price` kosong, `variant` tidak diketahui → `''`, `origin = backfill`). Tahun produksi seri grafik tidak tercantum. **Diputuskan di D-28:** tetap diambil sebagai seri `variant = ''`; tanggal yang sudah di-scrape harian dibuang. Job `ubs-history` (`apps/scraper/src/backfill/ubs-history.ts`) memanggil `chart_interval/GOLD/1095`.

### 5.2 Pegadaian (`pegadaian.ts`)

Hasil riset P0-08 (25 Okt 2026, fixture di `apps/scraper/test/fixtures/pegadaian/`):

- **Halaman:** Nuxt 3; harga **tidak** ada di HTML SSR, melainkan dimuat klien dari endpoint same-origin (proksi ke `agata.pegadaian.co.id`). Halaman memuat skrip Cloudflare *challenge-platform* (JSD) di latar, tetapi endpoint JSON tidak memerlukannya.
- **Endpoint utama:** `GET https://pegadaian.co.id/gold/prices/table` → `application/json`, ±19 KB. `curl`/`fetch` biasa dengan User-Agent proyek cukup; **tidak** ada token, cookie, atau header wajib (`fetch_method: api`).
- **Bentuk respons:** `{ responseCode: "2000000100", responseDesc: "Approved", data: VendorPrices[] }`. Setiap `VendorPrices`: `idHarga` (epoch ms, waktu entri harga dibuat), `tglBerlaku` (`YYYY-MM-DD`, tanggal harga berlaku), `keterangan` (mis. `"JUAL EB 241026 PER II"`), `idVendor` (kode 14 digit), `namaVendor`, `hargaMuliaDetails: [{ idHargaDetail, berat, hargaJual, hargaBeli }]`, `timestamp` (epoch ms, sama untuk semua vendor — waktu **snapshot harian** ±18.32 WIB, bukan update harga; lihat "Jadwal snapshot").
- **Vendor:** 10 vendor, termasuk varian yang tidak ditampilkan di tabel halaman (ANTAM MULIA RETRO, LOTUS ARCHI, UBS DISNEY/ANNA/ELSA/MICKEY FULLBODY, BATIK SERIES). Parser memetakan lewat `idVendor` (D-20): `00005201808001` → `antam`, `00005201808002` → `ubs`, `00005202003010` → `galeri24`; vendor lain diabaikan (tidak dikarantina), dicatat jumlahnya di `RUN`. `GET /gold/prices/vendors?isRequest=true` mengembalikan tiga vendor yang ditampilkan halaman — dipakai sebagai cek silang, bukan sumber utama.
- **Gramasi:** `hargaMuliaDetails` memuat semua 25 gramasi templat; `hargaJual = 0` berarti tidak dijual dan dibuang. Gramasi berharga per 24 Okt 2026: Galeri 24 0,5–1.000 g (11), ANTAM 0,5–100 g termasuk 3 g (9), UBS 0,5–500 g (10) — sama dengan `config/catalog.yml`.
- **Buyback (jawaban awal Q-1):** **tidak tersedia** untuk emas batangan; `hargaBeli` selalu `null`, dan halaman hanya menampilkan satu kolom harga per brand. `buyback_price` Pegadaian selalu kosong (D-07). Buyback hanya ada untuk **Tabungan Emas** (`GET /gold/prices`, per 0,01 g; grafik 360 hari di `GET /gold/prices/chart`). Sejak 31 Okt 2026 masuk cakupan (D-30), lihat butir Tabungan Emas di bawah.
- **Pemetaan kolom:** `tglBerlaku` → `date` dan `data_date`; `hargaJual` → `sell_price`; `berat` → `weight_g` (lewat `canonicalWeight`); `idHarga` → `source_updated_at` (`jakartaIso`); `variant = ''`, `location = ''`, `product = gold_bar`.
- **Tabungan Emas (D-30, `pegadaian@1.1.0`):** `fetchRaw` memanggil `/gold/prices/table` lalu `/gold/prices` (jeda 2 detik); raw = `{ table, savings }`, dan parser tetap menerima raw lama (tabel saja). `GET /gold/prices` → `data: { tglBerlaku, hargaJual, hargaBeli, unit: "0.01", id }`. Satu baris: `brand pegadaian`, `product gold_savings`, `weight_g 0.01` (harga per 0,01 g apa adanya, tidak diskalakan), `hargaJual` → `sell_price`, `hargaBeli` → `buyback_price`, `id` → `source_updated_at`, `date` = `tglBerlaku` Tabungan Emas sendiri (boleh berbeda dari tabel batangan; V-06 tetap memakai tanggal tabel). Satuan selain 0,01 atau harga kosong → `PARSE_ERROR`. Harga hari berikutnya bisa terbit malam sebelumnya (fixture: harga 25 Okt dibuat 24 Okt 18.53 WIB). **Histori:** `GET /gold/prices/chart` → `allGrafik[]` per `tipe` (`jual`/`beli`) × `timeInterval` (7/30/90/180/360); job `pegadaian-savings` memakai interval terpanjang. Uji 31 Okt 2026: 360 hari berturut-turut (6 Nov 2025 → 31 Okt 2026), nilai hari terakhir sama dengan `/gold/prices`.
- **Lotus Archi (P6-07, `pegadaian@1.2.0`):** `00005202001009` → `lotusarchi`, brand **opsional**: harga jual saja (`hargaBeli` null), tidak dihitung di V-04, dan tidak ikut cek "tglBerlaku sama" (`dataDate`/`sourceUpdatedAt` dari tiga brand wajib). Tanggal beda/tidak valid atau buyback ≥ jual → barisnya dibuang + `RUN.error_message` (note), run tetap sukses. Gramasi 1, 5, 10, 25, 50, 100 g (fixture + arsip raw 26 Okt–Nov 2026). Histori dari arsip raw: job lokal `pegadaian-raw-brand` (P6-08).
- **Tanggal & stale:** pada fixture hari Minggu, `tglBerlaku` = Sabtu (harga emas batangan tidak diperbarui Minggu), sedangkan Tabungan Emas `tglBerlaku` = Minggu. `stale` bila `tglBerlaku` < tanggal Jakarta hari ini; kegagalan hanya pada hari yang diharapkan (Q-6). Bila tiga vendor target punya `tglBerlaku` berbeda, run `failed` (`VALIDATION_FAILED`).
- **Pembaruan dalam sehari:** `keterangan` memuat `PER II` dan `idHarga` 24 Okt bertanggal ±10.18–10.35 WIB; harga tampaknya bisa ditetapkan lebih dari sekali per hari ("periode"). Run `retry` 13.25 WIB akan meng-update baris yang sama bila harga berubah (DATA-MODEL §5, revisi tercatat). Pola periode dikonfirmasi saat observasi P1-11.
- **Risiko jadwal (untuk P1-08/P1-11):** PRD semula memperkirakan update ±07.30 WIB, tetapi `idHarga` menunjukkan harga 24 Okt dibuat 10.18–10.35 WIB — **tepat di sekitar slot primary 10.25 WIB** (cron GitHub juga sering terlambat 5–30 menit). Akibatnya slot primary bisa membaca campuran periode lama/baru antar vendor (ditangkap aturan "tglBerlaku sama") atau harga periode I yang lalu direvisi di slot retry. Bila pola ini konsisten selama observasi, geser slot primary ke ±11.05 WIB atau andalkan slot retry untuk Pegadaian.
- **Harga Minggu & periode (P1-07, 26 Okt 2026):** respons Senin 09.43 WIB berisi `tglBerlaku` = Minggu 25 Okt, `keterangan` `JUAL EB 251026 PER I`, `idHarga` **Sabtu 18.08–18.31 WIB**, nilai sama dengan Sabtu. Jadi harga hari berikutnya (periode I) diterbitkan malam sebelumnya, termasuk untuk hari Minggu; temuan P0-08 "tidak diperbarui Minggu" hanya karena fixture diambil 08.50 WIB. Harga Senin belum ada pukul 09.43 (Minggu malam tidak menerbitkan periode I untuk Senin). `update_calendar` tetap `daily`; pola final di P1-11. Fixture: `prices-table-2026-10-26-monday-per-i.json`.
- **Jadwal snapshot (26 Okt 2026, D-25):** `timestamp` per vendor pada tiga pengamatan (diambil Minggu 08.50, Senin 09.43, Senin 18.34 WIB) adalah 24, 25, dan 26 Okt pukul **18.32.05 WIB**. Snapshot hari D hanya memuat harga ber-`tglBerlaku` D; harga yang sudah dibuat untuk D+1 (mis. harga Senin dibuat Minggu 18.19 WIB) baru tampil di snapshot D+1. Sebelum ±18.32 WIB endpoint selalu berisi harga kemarin, sehingga Pegadaian dijalankan di **jendela malam** `scrape-retail` (19.05 WIB primary, 21.05 WIB retry). Ini mengoreksi dua butir di atas: periode II tidak terlihat siang hari, dan "harga Minggu terbit Sabtu malam" berarti *dibuat* Sabtu malam tetapi baru *tampil* Minggu 18.32 WIB.
- **Jam snapshot teramati (25 Okt – 11 Nov 2026, D-42):** snapshot hari D terbit ±18.17–21.27 WIB hari D dan biasanya bertahan sampai snapshot berikutnya (±24 jam), kecuali 11 Nov: snapshot 11 Nov terbit **00.05 WIB**, sehingga snapshot 10 Nov hanya tampil ±5 jam. Pegadaian kini ikut keempat slot dengan `accept_previous_day` (tanggal data sasaran − 1 s/d tanggal run diterima).
- **Fallback:** Playwright membaca tabel DOM ("Harga Emas Batangan") tetap disiapkan bila endpoint berubah/diblokir, tetapi bukan jalur utama.
- **Validasi khusus:** setiap brand target punya ≥ 5 gramasi berharga (V-04); `responseCode = 2000000100`.

### 5.3 Logam Mulia / Antam (`logammulia.ts`)

> **Status riset P0-09 (25 Okt 2026): tertahan.** Prototipe `apps/scraper/scripts/prototype-logammulia.ts` (Playwright 1.64 + `playwright-extra` + stealth) berjalan, tetapi seluruh domain `logammulia.com` mengembalikan **HTTP 503** dari Akamai dengan halaman "Maintenance": *layanan operasional tutup sementara karena sedang mempersiapkan aplikasi versi terbaru*. Hasilnya sama lewat `curl` biasa dan untuk semua path (`/id`, `/robots.txt`, `/data-base-price/*`), jadi ini bukan blokir bot. Langkah di bawah **belum terverifikasi** dan bisa berubah total bila versi baru mengganti endpoint atau mekanisme token. Fixture maintenance disimpan; saat situs kembali, jalankan ulang prototipe (1–2 kali), simpan fixture jual & buyback, lalu perbarui bagian ini.
>
> **Pembaruan 26 Okt 2026 — situs versi baru, P1-06 tertahan (D-24).** Situs kembali sebagai aplikasi Nuxt di `https://logammulia.com/` (tanpa `www`, `/id` dialihkan). Tidak ada token CSRF maupun endpoint `/data-base-price/*`. Data dimuat dari `api.logammulia.com/api/miscservice/…` (`commodity-v2/getPrice`, `commodity-v2/getBuyIndividualPgold?startDate&endDate`, `PriceByBranch/list/v2`, …) dengan body dan respons **terenkripsi** (base64, header `x-signature-token`, `device-id`). Halaman `/harga-emas` menampilkan "Terakhir diperbarui" + tabel Emas Batangan 12 gramasi 0,5–1.000 g (Harga Dasar dan +PPh 0,25%) per butik (default Jakarta Ekspedisi), serta grafik ApexCharts 1 g Harga Beli/Harga Jual maksimal 6 bulan. Playwright + stealth dapat membukanya; **Playwright biasa dengan User-Agent proyek dijawab Akamai "Access Denied"**, juga `curl` ke `robots.txt`. D-24 semula memutuskan tidak menembus proteksi ini; D-26 mengubahnya (stealth dipakai, enkripsi API tetap tidak dibongkar). Langkah bernomor di bagian bawah adalah rancangan lama dan tidak berlaku.
>
> **Implementasi 26 Okt 2026 (D-26) — berlaku, menggantikan rancangan lama di bawah.** `src/sources/logammulia.ts`:
> 1. Chromium headless via `playwright-extra` + stealth, `goto('https://logammulia.com/harga-emas', networkidle, 60 s)`. Status ≠ 200: judul `Maintenance` → `FETCH_HTTP` `MAINTENANCE`; "Access Denied"/403 → `BLOCKED`.
> 2. Tunggu "Terakhir diperbarui" dan "Harga Dasar"; tekan Escape (popup `v-overlay` menutupi halaman), lalu `dispatchEvent('click')` pada tab grafik "Harga Jual" dan tunggu grafik `chart-harga-emas-jual` berisi data.
> 3. Raw (`application/json`): `{ url, text: innerText(body), chart: { sell, buyback } }`; `sell`/`buyback` = `series[0].data` ApexCharts `chart-harga-emas` (Harga Beli = jual Antam) dan `chart-harga-emas-jual` (Harga Jual = buyback), titik `{ x: epoch ms waktu harga ditetapkan, y: harga 1 g }`, default 1 minggu, bisa >1 titik per hari (25 Okt: 07.34 dan 14.26 WIB).
> 4. Parse: tanggal + jam dari `Terakhir diperbarui: Senin, 26 Oktober 2026 | 07:58 WIB` → `date`, `data_date`, `source_updated_at`. Tabel antara baris "Emas Batangan" dan "Perak Batangan": `0.5 gr` / Harga Dasar / Harga +PPh → 12 baris, `sell_price` = Harga Dasar. Gift Series dan produk tematik diabaikan. `buyback_price` hanya 1 g = titik buyback terakhir pada tanggal itu. Titik jual 1 g terakhir hari itu harus sama dengan tabel; bila tidak (atau tidak ada titik) → `stale`, buyback `null`.
> 5. Validasi: V-04 ≥ 12 gramasi, V-06 tanggal data = hari ini. V-07 dihapus.
> 6. Pengamatan 19–26 Okt 2026: harga ditetapkan 07.34–08.40 WIB setiap hari termasuk Minggu, jadi jendela `day` (10.25 WIB) cukup. Fixture: `harga-emas-2026-10-26.json` (raw asli). Konfigurasi Nuxt halaman memuat kunci enkripsi API; jangan disimpan ke fixture/raw.
>
> Klasifikasi untuk P1-06: HTTP 503 + `<title>Maintenance</title>` → `failed` dengan `error_code = FETCH_HTTP` dan pesan `MAINTENANCE` (bukan `BLOCKED`), agar Issue membedakan situs tutup dari pemblokiran.

1. Chromium headless via `playwright-extra` + plugin stealth.
2. `goto('https://www.logammulia.com/id', { waitUntil: 'networkidle', timeout: 60_000 })`.
3. Token: `page.inputValue('input[name="_token"]')`.
4. Dari dalam konteks halaman (`page.evaluate` + `fetch`), header `Accept: application/json`, `X-Requested-With: XMLHttpRequest`, jeda 5 detik antar panggilan:
   - jual: `/data-base-price/gold_eai/sell?_token=<token>&transition=1`
   - buyback: `/data-base-price/gold/buy?_token=<token>`
5. Respons: `[timestamp_ms, harga][]` untuk 1 g (jual sejak Jan 2010 ±5.150 titik; buyback sejak Nov 2015 ±3.600 titik, per 23 Okt 2026).
6. Normalisasi: timestamp → tanggal `Asia/Jakarta`; titik terakhir per hari = penutupan; `brand=antam`, `product=gold_bar`, `weight_g=1`, `location=jakarta`. Jual dan buyback digabung per tanggal menjadi satu baris; tanggal sebelum Nov 2015 hanya berisi `sell_price`. `source_updated_at` = timestamp terbaru dari kedua titik terpilih.
7. Kedua endpoint harus sukses; bila salah satu gagal, seluruh run gagal (atomik).
8. Merge menulis hanya tanggal baru/berubah (DATA-MODEL §5). Raw mentah disimpan hanya bila sha256 berbeda dari snapshot terakhir. Revisi > 20 baris histori dalam satu run → karantina `MASS_REVISION`.

```ts
import { chromium } from 'playwright-extra';
import stealth from 'puppeteer-extra-plugin-stealth';

chromium.use(stealth());
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto('https://www.logammulia.com/id', { waitUntil: 'networkidle', timeout: 60_000 });
const token = await page.inputValue('input[name="_token"]');

const getSeries = (url: string) =>
  page.evaluate(async (u) => {
    const res = await fetch(u, { headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as [number, number][];
  }, url);

const sell = await getSeries(`/data-base-price/gold_eai/sell?_token=${token}&transition=1`);
await page.waitForTimeout(5_000);
const buyback = await getSeries(`/data-base-price/gold/buy?_token=${token}`);
await browser.close();
```

**Aturan wajib:** exit non-nol bila token tidak ada / HTTP ≠ 200 / respons bukan array JSON; titik terakhir ≤ 3 hari; jumlah titik histori tidak menyusut dibanding run sebelumnya; tidak ada sumber pengganti bila gagal.

### 5.4 XAU/USD (`xaus.ts`)

- Harian: `GET https://xaus.com/api/v1/history` → ambil penutupan **10 hari terakhir** dan upsert semuanya (menutup akhir pekan, libur, dan run yang terlewat; baris yang sama tidak disentuh). Penutupan hari berjalan tidak diambil karena belum final.
- Spot: `GET https://xaus.com/api/v1/spot?compact=1` → ditimpa ke `data/macro/spot.json` (tidak masuk CSV), dipakai sebagai titik bergaris putus.
- Tolak respons basi (V-10): histori bila `data_state.status ≠ "fresh"`, spot bila `stale: true`.

Hasil riset P0-10 (25 Okt 2026, fixture di `apps/scraper/test/fixtures/xaus/`):

- **Akses:** JSON publik tanpa API key; `curl` biasa cukup. Respons di-cache CDN (`Cache-Control: max-age=1800, s-maxage=21600`).
- **`/history`:** `{ symbol: "XAUUSD", interval: "daily", unit: "troy_oz", points: [{ d, c, h, l }], count, updated_at, data_state: { status, as_of, age_seconds }, price_source }`. `d` = tanggal perdagangan, `c` = penutupan. 1.258 titik, 2021-10-25 → 2026-10-23 (± 5 tahun), hanya hari perdagangan. **`price_source` = `"yahoo finance (GC=F)"`**, yaitu kontrak berjangka emas COMEX, bukan spot LBMA; selisihnya biasanya < 1% tetapi harus disebut di UI dan `config/sources.yml`.
- **Stale:** `/history` tidak punya field `stale` di akar; pakai `data_state.status` (`"fresh"`) untuk V-10. `/spot` punya `stale` (boolean) dan `fx_stale`.
- **`/spot?compact=1`:** `spot_usd_oz` (presisi 6 desimal), `price_as_of`, `price_source: "gold-api.com"` — **sumber berbeda** dari histori. Bidang lain (BTC, cadangan bank sentral, dsb.) diabaikan.
- **Tanggal:** fixture hari Minggu: titik terakhir `/history` = Jumat 23 Okt; spot tetap ada (harga terakhir pasar).

### 5.5 USD/IDR JISDOR (`jisdor.ts`)

- Sumber: halaman histori JISDOR di bi.go.id (terbit 15.15 WIB hari kerja).
- Setiap run mengambil **10 hari terakhir** dan meng-upsert semuanya.
- Fallback harian bila BI tidak dapat diakses (termasuk halaman "Akses Ditolak" ber-HTTP 200, D-85): Frankfurter `usd_idr_ecb` (disimpan sebagai seri terpisah, bukan menimpa JISDOR).

Hasil riset P0-10 (25 Okt 2026, fixture di `apps/scraper/test/fixtures/jisdor/`):

- **Halaman:** `https://www.bi.go.id/id/statistik/informasi-kurs/jisdor/default.aspx`, SharePoint / ASP.NET WebForms (±640 KB, `__VIEWSTATE` ±230 KB). Tidak ada tantangan bot; `fetch` biasa + User-Agent cukup. Server memasang cookie sesi (`cookie_BIWEB`, `TS…`).
- **Harian (D-21):** `GET` halaman saja sudah berisi tabel `table.table-striped` dengan **10 hari kerja terakhir** (`Tanggal | Kurs`, mis. `23 Oktober 2026 | Rp 18.069,00`), persis kebutuhan "10 hari terakhir" — satu request, tanpa postback. Tanggal berformat `D NamaBulan YYYY` (bulan Indonesia) → perlu peta nama bulan; kurs dibaca dengan `parseRupiah` (akhiran `,00`; nilai sen non-nol akan gagal keras).
- **Backfill (D-21):** postback form: `GET` halaman (ambil semua `input[type=hidden]` + cookie), lalu `POST` ke URL yang sama dengan `__EVENTTARGET = …$ButtonExport`, `…$TextBoxFrom` / `…$TextBoxDateTo` / `…$HiddenFieldDateFrom` / `…$HiddenFieldDateTo` = `dd/mm/yyyy`. Respons `xlsx` (`Informasi Kurs Jisdor.xlsx`), satu sheet: judul, baris kosong, header `NO | Tanggal | Kurs`, lalu data. Satu postback 20/05/2013–24/10/2026 = **3.251 baris** (78 KB). Sel berupa **teks**: tanggal `M/D/YYYY 12:00:00 AM` (format AS), kurs `9.760,00` (format Indonesia).
- **Nama field** memuat ID web part SharePoint (`ctl00$ctl51$g_8e393016_…$ctl00$`); parser mencari field berdasarkan akhiran (`$TextBoxFrom`, `$ButtonExport`) agar tahan bila ID berubah.
- **Cek silang:** 23 Okt 2026 JISDOR 18.069 vs ECB 18.107,80 (selisih 0,2%, wajar karena jam penetapan berbeda).

### 5.6 Backfill makro (sekali jalan)

| Skrip | Sumber | Seri | Rentang |
| --- | --- | --- | --- |
| `backfill/worldbank.ts` | Pink Sheet XLSX (monthly) | `xau_usd_oz` frekuensi `M` | 1996 → bulan lalu |
| `backfill/xaus.ts` | `/api/v1/history` | `xau_usd_oz` frekuensi `D` | 5 tahun terakhir |
| `backfill/ecb.ts` | Frankfurter `v2/rates.csv` | `usd_idr_ecb` = EUR/IDR ÷ EUR/USD | **4 Jan 1999** → kini |
| `backfill/jisdor.ts` | Ekspor XLSX JISDOR (§5.5) | `usd_idr_jisdor` | 20 Mei 2013 → kini |
| `backfill/annual-fx.ts` | API World Bank WDI `PA.NUS.FCRF` (D-33) | `usd_idr_annual` frekuensi `A` | 1996–1998 |

Hasil riset P0-10 (25 Okt 2026, fixture di `apps/scraper/test/fixtures/{frankfurter,worldbank}/`):

- **Frankfurter:** `GET https://api.frankfurter.dev/v2/rates.csv?base=EUR&quotes=IDR,USD&from=1999-01-01&to=<hari ini>&providers=ecb` → `text/csv` long format `date,base,quote,rate`; satu request = seluruh histori (14.242 baris, 7.121 tanggal kerja ECB, 1999-01-04 → kini, ±380 KB, tidak ada tanggal yang kehilangan IDR atau USD). Tanpa API key. URL tanpa `/v2` mengembalikan 404; API v1 (`/v1/1999-01-01..?base=EUR&symbols=IDR,USD`, JSON) setara dan menjadi cadangan. Fallback harian JISDOR memakai URL yang sama dengan `from` = 10 hari lalu.
- **World Bank Pink Sheet:** halaman https://www.worldbank.org/en/research/commodity-markets menautkan `https://thedocs.worldbank.org/en/doc/<hash>-<kode-rilis>/related/CMO-Historical-Data-Monthly.xlsx`; **hash berubah setiap rilis**, jadi scraper membaca halaman lalu mengambil tautan berakhiran `CMO-Historical-Data-Monthly.xlsx`. File ±590 KB, sheet `Monthly Prices`: baris judul ("Updated on October 02, 2026"), baris nama komoditas (kolom `Gold`, saat ini indeks 69 dari 89), baris satuan (`($/troy oz)`), lalu data dengan label periode `YYYYMmm` (1960M01 → bulan lalu). Nilai emas berupa **bilangan bulat** (dibulatkan World Bank). Parse berdasarkan nama kolom `Gold`, bukan posisi. Rilis bulanan ±tanggal 2 memuat bulan sebelumnya, sesuai aturan `plan` (tanggal ≥ 5).
- **Pustaka XLSX:** SheetJS dipasang dari CDN resmi (`https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`) karena paket `xlsx` di registri npm berhenti di 0.18.5 yang memiliki kerentanan yang sudah diketahui (D-21).

### 5.7 Galeri24 (`galeri24.ts`)

- **Endpoint:** `GET https://galeri24.co.id/api/gold-prices/page-data?take=1000&date=YYYY-MM-DD` → `{ count, results: GoldPrice[] }` (±111 baris, 19 vendor). Parameter `date` diabaikan server; respons selalu harga yang berlaku hari ini. Fallback: `GET /harga-emas` → `<script id="__NUXT_DATA__">` (devalue Nuxt 3, reviver identitas untuk `Reactive`/`Ref`/…) → `data.goldPrice`. Raw = `{ via: page-data | nuxt, body }`.
- **Field:** `vendorCode`, `date`, `denomination`, `price`, `margin`, `sellingPrice`, `buybackPrice`, `status`, `updatedAt` — semua angka berupa string. `buybackPrice "0"` → kosong.
- **Pemetaan:** vendor → brand/varian (D-64, D-65): Antam, UBS, Galeri24 wajib; Lotus Archi dan Antam non-Pegadaian (`variant = non_pegadaian`) opsional. `status ≠ 1` dan vendor lain diabaikan; duplikat kunci → `updatedAt` terbesar. `source_updated_at` = `updatedAt` (+07:00). `price`/`margin` hanya di raw (V-12).
- **Waktu terbit:** harga tanggal D dibuat D−1 ±17.50–21.40 WIB, revisi pagi D (mis. Antam 10.14 WIB). Halaman tetap menampilkan D sampai tengah malam. Harga final hari D muncul ±10.15–11.01 WIB; jendela `midday` (11.20/13.20/16.20 WIB, D-67). Kalender `daily` (D-68).
- **Validasi khusus:** V-04 ≥ 5 gramasi per brand wajib (`variant = `), V-12 rumus harga jual, tanggal sama antar brand wajib.
- **Histori (P6-11, Q-7):** `GET /api/gold-prices?take=10000&page=N`, urut `date` menurun, 18 halaman sejak 1 Feb 2024.

### 5.8 Lotus Archi (`lotusarchi.ts`)

- **Endpoint (D-65):** dua `GET` JSON yang mengisi halaman /pricing/, project User-Agent saja (tanpa Origin/Referer), jeda `pauseMs` (5 detik) di antaranya: `https://api.lotusarchi.com/harga-display` → `{data:[{id, produk, type, harga}]}` (harga jual per keping, **tanpa tanggal**) dan `https://lotusarchi.com/wp-json/la/v1/harga-gold` → `{data:[{harga_id, harga_emas, buyback_emas, tanggal}]}` (harga dasar + buyback per gram per tanggal, histori sejak 27 Feb 2025). Tabel HTML statis di `/pricing/` tersembunyi dan basi, jadi tidak dipakai. Dua request per run adalah penyimpangan dari NFR-12 yang disetujui pemilik. Probe runner GitHub lolos 17 Nov 2026 (P6-01). `403`/`429`/`503` berisi tantangan, atau HTTP 200 berisi tantangan (`Just a moment`, `cf-chl`, `challenge-platform/h/`) → `BLOCKED`, tanpa penyamaran (D-24); respons 200 bukan JSON → `PARSE_ERROR`.
- **Raw (D-22):** `{ display: <harga-display utuh>, gold: <harga-gold, 10 baris terbaru> }` (±1 KB), `application/json`.
- **Parse:** baris emas dari `display` dengan `type = gold` dan `produk` cocok `^\d+(,\d+)? gr$` (0,1–100 g); `0,5 gr WB`, `Paper Gold …`, dan perak dilewati. `harga-gold`: satu baris per `tanggal` (`harga_id` terbesar menang untuk revisi). Bentuk tak dikenal (data kosong, tanggal/angka tidak valid, "1 gr" hilang) → `PARSE_ERROR`.
- **Aturan sinkronisasi** (`display` tak bertanggal): `display` "1 gr" harus sama dengan `harga_emas` tanggal terbaru → `dataDate` = tanggal itu. Bila sama dengan tanggal yang lebih lama, `display` belum diperbarui: dipakai tanggal lama itu dan hasil ditandai `stale` (V-06). Bila tidak cocok dengan tanggal mana pun → `PARSE_ERROR` ("tidak cocok dengan harga_emas tanggal mana pun").
- **Pemetaan:** `source = brand = lotusarchi`, `product = gold_bar`, `variant = ''`, `sell_price` = harga keping. `buyback_price` **hanya baris 1 g** = `buyback_emas` tanggal itu (per gram, pola Logam Mulia, D-26, D-39); gramasi lain tidak dikalikan. `harga_emas` (harga dasar) hanya di raw. `source_updated_at = null` (tanpa jam terbit); web menampilkan tanggal saja seperti UBS (D-19).
- **Validasi:** V-04 ≥ 8 gramasi (`MIN_ROWS.lotusarchi`), V-03 pada baris 1 g, V-06 dari `dataDate`; V-02 dari katalog `lotusarchi × lotusarchi` (0,1–100 g, `active_from` 2026-11-17).
- **Jadwal:** `schedule_window: afternoon` (percobaan awal 13.20 WIB, lalu 16.20), `update_calendar: business_days_id`, `accept_previous_day: true`, `stale_is_error_on_expected_day: true` (D-68). Probe P6-01: ±12.00 WIB masih tanggal kemarin, 13.20 WIB sudah hari ini. Sabtu kadang terbit (11 dari 46 Sabtu 2026 kosong) dan tetap diambil, tetapi bukan hari yang diharapkan.
- **Probe:** `checkLotusArchi(display, gold, today)` memeriksa kedua endpoint (≥ 8 gramasi, "1 gr", baris `harga-gold`, sinkron informatif, tanggal ≤ 3 hari).

### 5.9 Hartadinata / EMASKU (`hrtagold.ts`)

- **Endpoint (D-69):** satu `GET https://hrtagold.id/api/v1/brandings/price/daily` (JSON tanpa token; User-Agent proyek, tanpa Origin/Referer/cookie) yang mengisi hrtagold.id/id/gold-price. `403`/`429`/`503` atau HTTP 200 berisi tantangan (`Just a moment`, `cf-chl`) → `BLOCKED`, tanpa penyamaran (D-24); respons bukan JSON atau bentuk tak dikenal → `PARSE_ERROR`. Probe runner GitHub lolos 21 Nov 2026 (run 44864330585). `robots.txt` hanya mengembalikan HTML SPA (tidak ada aturan). Syarat & Ketentuan §9 melarang menyalin/mempublikasikan Konten HRTA; risikonya diterima pemilik (Q-11, D-69).
- **Raw (D-22):** respons JSON utuh, `application/json`.
- **Bentuk respons:** `{ code: 200, updated_date: "2026-11-21T08:12:26+07:00", data: [{ series_id, series: "Gold" | "Prime", is_origin, created_at, prices: [{ gramasi_id, gramasi, price, buyback_price }] }] }`. Angka berupa number (`gramasi` desimal: 0.1, 0.25, 0.5). Urutan `prices` tidak menurut gramasi, jadi parser tidak bergantung pada urutan.
- **Pemetaan:** `source = hrtagold`, `brand = emasku`, `product = gold_bar`. Seri `Gold` → `variant = ''` (17 gramasi: 0,1–1.000 g); seri `Prime` → `variant = 'prime'` (25/50/100 g), **opsional**; seri lain dilewati + `note`. `sell_price` = `price`, `buyback_price` = `buyback_price` **per keping untuk setiap gramasi**, tidak pernah dihitung dari 1 g (buyback per gram turun pada ≥ 250 g). `price`/`buyback_price` `0` atau null → kosong. `source_updated_at` = `updated_date` (dinormalkan ke +07:00) untuk seluruh tabel (tanpa waktu per baris), `data_date` = tanggal WIB-nya; karena itu baris tidak pernah carry-over (D-66). Harga jual sudah termasuk pajak menurut Syarat & Ketentuan (Q-9); disimpan apa adanya.
- **Validasi:** V-04 ≥ 12 baris Gold (`MIN_ROWS.hrtagold`, Prime tidak dihitung); V-03: pelanggaran pada Gold menggagalkan run, pada Prime baris dibuang oleh `validate()` + catatan di `RUN.error_message`; cek lunak buyback Prime = buyback Gold untuk gramasi sama (berbeda → catatan saja); V-02 dari katalog `hrtagold × emasku` (0,1–1.000 g, kunci tanpa `variant` sehingga Prime ikut grup, `active_from` 2026-11-21).
- **Jadwal (sementara, Q-10 terbuka):** `schedule_window: day`, `update_calendar: daily`, `accept_previous_day: true`, `stale_is_error_on_expected_day: false` (alarm stale mati sampai kalender terbukti, pola D-68). Sampel: 21 Nov 2026 (Sabtu) terbit 08.12 WIB. Catatan observasi: `updated_date` run pertama (11.39 WIB) berbeda dari yang terlihat pukul 08.30 WIB dan 11.05 WIB (08:12:26) dengan harga 0,1 g dan 0,25 g identik, jadi situs menimpa cap waktu di tengah hari (revisi atau simpan ulang). P7-08 memutuskan slot "final" dan jadwal/kalender akhir.
- **Histori:** tidak ada (Q-8). Seri `emasku` mulai 21 Nov 2026.
- **Probe:** `checkHrtaGold(body, today)` memeriksa 200 JSON, `code = 200`, `updated_date` valid, Gold ≥ 12 gramasi dan Prime ada, semua harga bilangan bulat > 0, `buyback < price`, tanggal ≤ 3 hari.

## 6. Pipeline

Ringkasan; YAML lengkap, kontrak antar job, logika slot, notifikasi, matriks kegagalan, kredensial, dan pengaturan Vercel ada di [WORKFLOWS.md](./WORKFLOWS.md).

| Workflow | Jadwal (WIB) | Isi |
| --- | --- | --- |
| `scrape-retail.yml` | Dipicu Cloudflare (D-46): jendela siang 09.05 (primary), 12.05 (retry); jendela sore 15.05 (primary), 17.05 (retry) (D-63); jendela malam 19.05 (primary), 22.05 (retry). Cadangan GitHub: 04.15, 09.15, 19.15 (retry) | Siang: Logam Mulia. Sore: UBS Lifestyle (D-63). Malam: —. Keempat slot: Pegadaian (D-42, sebelumnya malam saja, D-25) |
| `scrape-macro.yml` | 16.40 hari kerja (Cloudflare); cadangan GitHub 16.45 (retry) | xaus, JISDOR (+ World Bank bulanan) |
| `freshness.yml` | 22.15 | Deteksi sumber/workflow berhenti |
| `backfill.yml`, `quarantine.yml`, `probe.yml` | Manual | Histori, tinjauan karantina, uji sumber |
| `ci.yml` | PR / push kode | Lint, typecheck, test, build |

Alur setiap workflow penulis data: `plan → scrape (matrix per sumber) → merge + commit → notify`, dengan `concurrency: data-write` agar hanya ada satu penulis.

## 7. Aturan validasi (gerbang kualitas)

Tingkat **run** = seluruh hasil sumber itu tidak ditulis (`failed`). Tingkat **baris** = baris itu masuk karantina, sisanya ditulis (`partial`). Lihat DATA-MODEL §5.

| Kode | Aturan | Berlaku untuk | Tingkat | Bila gagal |
| --- | --- | --- | --- | --- |
| V-01 | Lolos skema `zod` (tipe, kolom wajib, enum, minimal satu harga terisi) | Semua | Run | `SCHEMA_INVALID` |
| V-02 | `source × brand × product × weight_g` ada di `config/catalog.yml` dan aktif | Harga ritel | Baris | Karantina `UNKNOWN_ITEM` → tambahkan ke katalog lalu setujui |
| V-03 | `buyback_price < sell_price` pada baris yang sama. Galeri24: baris opsional (Lotus Archi, Antam non-Pegadaian) yang melanggar dibuang parser + `note`, bukan menggagalkan run; baris `sell_price = null` dilewati. hrtagold (P7-06): baris Prime (`variant = 'prime'`, opsional) yang melanggar dibuang `validate()` + catatan di `RUN.error_message`; pelanggaran pada Gold menggagalkan run. Cek lunak: buyback Prime ≠ buyback Gold untuk gramasi sama → catatan saja | Harga ritel | Run | `VALIDATION_FAILED` |
| V-04 | Jumlah baris ≥ minimum (UBS ≥ 13 untuk tahun berjalan; Pegadaian ≥ 5 per brand; Galeri24 ≥ 5 per brand wajib (Antam, UBS, Galeri24; hanya `variant = ''`, Lotus Archi dan non-Pegadaian tidak dihitung); hrtagold ≥ 12 baris Gold (`variant = ''`; Prime tidak dihitung); Logam Mulia ≥ 12, kecuali fallback satu baris 1 g dari grafik saat tabel gagal dibaca, P4-11) | Harga ritel | Run | `VALIDATION_FAILED` |
| V-05 | Harga per gram berubah ≤ ±10% dari nilai terakhir seri yang sama | Harga ritel | Baris | Karantina `PRICE_JUMP` |
| V-06 | Tanggal data = hari ini. UBS: titik terakhir grafik yang cocok dengan buyback 1 g tabel (D-19); Pegadaian: `tglBerlaku` (D-20) | UBS, Pegadaian | Run | `stale`; gagal hanya pada hari yang diharapkan |
| ~~V-07~~ | ~~Titik terakhir ≤ 3 hari; jumlah titik histori ≥ `status.history_points`~~ — dihapus (D-26), Logam Mulia memakai V-06 | — | — | — |
| V-08 | Kurs berubah ≤ ±5% per hari | USD/IDR | Baris | Karantina `PRICE_JUMP` |
| V-09 | Emas berubah ≤ ±8% per hari | XAU/USD | Baris | Karantina `PRICE_JUMP` |
| V-10 | Respons tidak basi: histori `data_state.status = "fresh"`, spot `stale = false` | xaus | Run | `STALE_SOURCE` |
| V-12 | `sellingPrice = ceil(price × (1 + margin/100) / 1000) × 1000`; parser menandai baris menyimpang lewat `ParseResult.suspect`, baris `sell_price = null` tidak dicek | Galeri24 | Baris | Karantina `PRICE_FORMULA` |
| V-11 | Revisi nilai histori (tanggal < kemarin) ≤ 20 baris per run | Semua | Run | Karantina seluruh batch `MASS_REVISION` |

## 8. Build web

`apps/web/scripts/build-data.ts` dijalankan sebelum `next build`:

| Output | Isi |
| --- | --- |
| `public/data/latest.json` | Harga terbaru per series + perubahan vs hari sebelumnya + isi `spot.json` |
| `public/data/series/{source}-{brand}.json` | Seri harian per sumber × brand, kolom ringkas |
| `public/data/macro/{series}.json` | Seri makro mentah per frekuensi |
| `public/data/derived/gold-idr-gram.json` | Rp/gram spot harian + seri kurs yang dipakai per titik |
| `public/data/derived/annual.json` | Rata-rata tahunan emas US$, kurs, Rp/gram + resolusi yang dipakai (DATA-MODEL §6.3) |
| `public/data/derived/premium-antam.json` | Premi Antam vs spot harian (*as-of join*) |
| `public/data/quality.json` | Kelengkapan per sumber per bulan, 90 run terakhir, karantina terbuka |
| `public/data/meta.json` | `SCHEMA_VERSION`, katalog series, status sumber, umur data, events, waktu build |
| `public/data/csv/*.csv` | Salinan CSV untuk unduhan |

Format seri ringkas untuk menekan ukuran: `{ "fields": ["date","variant","w","sell","buyback"], "rows": [["2026-10-24","2026",1,2488800,2291000], …] }`. Satu series di UI = filter `variant + w` atas file ini.

## 9. Pengujian

| Lapisan | Alat | Cakupan |
| --- | --- | --- |
| Parser | Vitest + fixture HTML/JSON asli | Setiap sumber ≥ 2 fixture (normal + kasus tepi) |
| Validasi | Vitest | Setiap aturan V-xx punya uji lolos dan gagal |
| Merge/upsert | Vitest | Insert / unchanged / update+revisi, ketiadaan ≠ hapus, urutan stabil, raw dedupe sha256, merge 2× = tanpa diff |
| Plan & notifikasi | Vitest | Pemilihan sumber per slot, kalender + libur, de-duplikasi Issue |
| Karantina | Vitest | Approve/reject, pemindahan ke `_resolved`, revisi tercatat |
| Turunan | Vitest | Rumus spread, Rp/gram, indeks, CAGR, premi, *as-of join* + toleransi, resolusi frekuensi tahunan |
| Web | Playwright Test | Smoke: setiap halaman render, filter URL bekerja |
| Kontrak live | Workflow `probe` manual | Fetch nyata tanpa menulis data |

## 10. Konvensi

- Commit data: `data: YYYY-MM-DD <source>✓|✗ …`; commit kode: Conventional Commits.
- Branch: ruleset `main` memblokir force-push dan penghapusan; bot push data dengan `GITHUB_TOKEN`; kode lewat PR dengan CI hijau (WORKFLOWS §6.1, D-17).
- CLI:
  ```bash
  pnpm --filter scraper start plan --workflow scrape-retail --event workflow_dispatch --root "$PWD"
  pnpm --filter scraper start scrape --source ubslifestyle --root "$PWD" --out "$PWD/out/ubslifestyle"
  pnpm --filter scraper start merge --in "$PWD/out" --root "$PWD" --summary "$PWD/summary/summary.json"
  pnpm --filter scraper start backfill --job worldbank --root "$PWD" --out "$PWD/out/backfill"
  pnpm --filter scraper start quarantine --path data/quarantine/pegadaian/2026-11-03-123-1.json --decision approve
  pnpm --filter scraper start reparse --source ubslifestyle --from 2026-11-01 --root "$PWD"
  pnpm --filter scraper start probe --source logammulia --root "$PWD"   # fetch tanpa menulis
  pnpm --filter scraper start freshness --root "$PWD"
  pnpm --filter scraper start check --root "$PWD"       # validasi config/ + status.json
  ```
- Uang disimpan sebagai integer rupiah; tidak ada float untuk harga ritel.
- Semua tanggal harga `Asia/Jakarta`; timestamp teknis UTC.
