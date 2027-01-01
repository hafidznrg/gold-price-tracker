# Catatan Keputusan

Log keputusan produk dan teknis (format ringkas ala ADR). Keputusan baru ditambahkan di bawah; keputusan yang diganti ditandai **Diganti oleh D-xx**, bukan dihapus.

| ID | Tanggal | Keputusan | Status |
| --- | --- | --- | --- |
| D-01 | 24 Okt 2026 | Git-as-database: CSV di repo GitHub, tanpa database | Diterima |
| D-02 | 24 Okt 2026 | GitHub Actions sebagai scheduler, Vercel sebagai hosting | Diterima |
| D-03 | 24 Okt 2026 | TypeScript dari ujung ke ujung, monorepo pnpm | Diterima |
| D-04 | 24 Okt 2026 | Skema *long format* dengan istilah netral `sell_price` / `buyback_price` | Diterima |
| D-05 | 24 Okt 2026 | Apache ECharts untuk grafik | Diterima |
| D-06 | 25 Okt 2026 | Antam LM: scraping endpoint JSON; bila gagal dibiarkan kosong | Diterima |
| D-07 | 25 Okt 2026 | Buyback Pegadaian: pakai data apa adanya | Diterima |
| D-08 | 25 Okt 2026 | Buyback UBS: simpan semua tahun produksi | Diterima |
| D-09 | 25 Okt 2026 | Repository publik | Diterima |
| D-10 | 25 Okt 2026 | Lokasi acuan Antam LM: Jakarta | Diterima |
| D-11 | 25 Okt 2026 | Pembanding spot dunia (XAU/USD × kurs) masuk v1 | Diterima |
| D-12 | 25 Okt 2026 | Non-komersial: pribadi dan portofolio data engineering | Diterima |
| D-13 | 25 Okt 2026 | Pisahkan konfigurasi (`config/`, ditulis manusia) dari state bot (`data/`) | Diterima |
| D-14 | 25 Okt 2026 | Merge berbasis nilai: baris tak berubah tidak disentuh, ketiadaan ≠ hapus, revisi dicatat | Diterima |
| D-15 | 25 Okt 2026 | Atomik per sumber untuk pelanggaran run; karantina per baris untuk pelanggaran baris | Diterima |
| D-16 | 25 Okt 2026 | *As-of join* eksplisit untuk metrik lintas seri | Diterima |
| D-17 | 25 Okt 2026 | Ruleset `main` tanpa wajib PR; bot push dengan `GITHUB_TOKEN` | Diterima |
| D-18 | 25 Okt 2026 | Paket `@gold/schema` diekspor sebagai sumber TypeScript (tanpa build); `update_calendar` tambah `monthly` | Diterima |
| D-19 | 25 Okt 2026 | UBS Lifestyle: tanggal data dari endpoint grafik, bukan blok "Updated"; `source_updated_at` kosong | Diterima |
| D-20 | 25 Okt 2026 | Pegadaian: endpoint `/gold/prices/table`, vendor dipetakan lewat `idVendor`, vendor lain diabaikan | Diterima |
| D-21 | 25 Okt 2026 | Cara ambil sumber makro: JISDOR GET + ekspor postback, Frankfurter v2 CSV, Pink Sheet via tautan halaman, SheetJS dari CDN | Diterima |

---

### D-01 — Git-as-database

**Konteks:** volume kecil (±45 ribu baris/tahun), satu penulis (bot), pembaca statis.
**Keputusan:** simpan data sebagai CSV per sumber per tahun di repo. JSON untuk web dibangun saat build dan tidak di-commit.
**Konsekuensi:** biaya nol, setiap perubahan teraudit lewat commit, diff terbaca. Bila nanti butuh query berat atau intraday, CSV dimuat ke DuckDB/SQLite saat build atau dipindah ke Postgres tanpa mengubah skema.

### D-02 — GitHub Actions + Vercel

**Konteks:** keputusan awal pemilik proyek.
**Keputusan:** cron GitHub Actions untuk scraping; push ke `main` memicu deploy Vercel.
**Konsekuensi:** cron bisa tertunda → jadwal di menit ganjil + slot ulang. Workflow terjadwal mati setelah 60 hari tanpa aktivitas → dicegah oleh commit data harian.

### D-03 — TypeScript monorepo

**Keputusan:** paket `schema` (zod) dipakai bersama oleh `scraper` dan `web`.
**Alternatif ditolak:** Python untuk scraper — skema harus ditulis dua kali.

### D-04 — Istilah netral

**Konteks:** UBS Lifestyle memakai "Harga Beli" untuk harga konsumen dan "Harga Jual" untuk buyback.
**Keputusan:** `sell_price` = toko menjual ke konsumen; `buyback_price` = toko membeli dari konsumen. Pemetaan dilakukan di parser.

### D-05 — ECharts

**Keputusan:** ECharts karena kuat untuk time series (`dataZoom`, multi-axis, area band, sumbu log, `markLine`).
**Alternatif:** TradingView Lightweight Charts — ringan, tetapi terbatas untuk grafik non-time-series.

### D-06 — Antam LM lewat endpoint JSON, tanpa cadangan

**Konteks:** logammulia.com memakai proteksi bot dan robots.txt-nya menolak akses otomatis. Grafik harganya memuat endpoint JSON yang mengembalikan seluruh histori 1 g.
**Keputusan:** scraping lewat sesi browser (Playwright + stealth) dan token CSRF. Bila gagal atau diblokir, hari itu dibiarkan kosong; **tidak** memakai harga Antam di Pegadaian sebagai pengganti dan **tidak** ada input manual.
**Konsekuensi:** seri Antam LM bisa berlubang atau berhenti; celah tercatat di `data/meta/runs/` dan ditampilkan apa adanya di grafik.

### D-07 — Buyback Pegadaian apa adanya

**Keputusan:** simpan buyback Pegadaian hanya bila ditampilkan di halaman; kolom dibiarkan kosong bila tidak ada.
**Tindak lanjut:** pertanyaan terbuka Q-1 di PRD.

### D-08 — Semua tahun produksi UBS

**Keputusan:** setiap tabel tahun produksi yang ditampilkan UBS Lifestyle disimpan, dibedakan lewat kolom `variant`.

### D-09 — Repository publik

**Konsekuensi:** menit GitHub Actions tanpa batas, data terbuka untuk portofolio, wajib menjaga agar secrets hanya lewat GitHub Secrets.

### D-10 — Lokasi acuan Jakarta

**Keputusan:** harga Antam LM diperlakukan sebagai harga Jakarta (`location = jakarta`), mewakili harga nasional. Endpoint tidak membedakan butik.

### D-11 — Pembanding spot dunia di v1

**Keputusan:** tambah seri XAU/USD dan USD/IDR; turunkan Rp/gram spot, grafik kelipatan (log), dan premi Antam.
**Sumber:** World Bank (bulanan, backfill), xaus.com (harian), JISDOR (harian, resmi), ECB via Frankfurter (backfill 1999–2013), kurs tahunan 1996–1998.

### D-12 — Non-komersial

**Konsekuensi:** Vercel Hobby cukup. Fokus portofolio → pengujian, validasi, dokumentasi, dan keterlacakan data menjadi kriteria selesai, bukan tambahan.

### D-13 — Konfigurasi terpisah dari state

**Konteks:** versi awal mencampur URL/jadwal sumber (diubah manusia) dan status terakhir (ditulis bot) di satu `sources.json`, sehingga setiap run bot menyentuh file yang juga diedit lewat PR dan rawan konflik.
**Keputusan:** `config/` (sources, catalog, holidays, events) hanya diubah lewat PR; `data/` hanya ditulis bot. `status.json` berisi state, `sources.yml` berisi konfigurasi.

### D-14 — Semantik merge berbasis nilai

**Konteks:** upsert yang selalu memperbarui `scraped_at` membuat setiap run menghasilkan diff, sehingga NFR-03 (idempoten) tidak terpenuhi, dan endpoint Logam Mulia yang mengembalikan seluruh histori akan menulis ulang ribuan baris setiap hari.
**Keputusan:** baris dengan nilai sama tidak disentuh; nilai berbeda di-update dan dicatat di `REVISION`; baris yang hilang dari sumber tidak dihapus. Detail di DATA-MODEL §5.

### D-15 — Atomik per sumber, karantina per baris

**Keputusan:** pelanggaran yang menandakan sumber rusak (skema, buyback ≥ jual, baris terlalu sedikit, histori menyusut) menggagalkan seluruh sumber. Pelanggaran yang menandakan satu nilai mencurigakan (lonjakan, gramasi baru) hanya menahan baris itu ke karantina. Revisi histori massal (> 20 baris) ditahan seluruhnya.

### D-16 — *As-of join*

**Keputusan:** penggabungan seri dengan tanggal berbeda memakai nilai terakhir ≤ tanggal acuan dengan toleransi; premi Antam memakai spot < tanggal acuan karena Antam menetapkan harga pagi berdasarkan penutupan sebelumnya. Detail di DATA-MODEL §6.2.

### D-17 — Proteksi branch

**Konteks:** branch protection "wajib PR" memblokir push data oleh `GITHUB_TOKEN`.
**Keputusan:** ruleset `main` hanya memblokir force-push dan penghapusan. Alternatif ketat (wajib PR + deploy key sebagai bypass) didokumentasikan di WORKFLOWS §6.1.

### D-18 — Schema sebagai sumber TypeScript; kalender `monthly`

**Konteks:** P0-02/P0-03. `packages/schema` dipakai `tsx` (scraper) dan nanti Next.js (web).
**Keputusan:** `@gold/schema` mengekspor `src/index.ts` langsung (`moduleResolution: Bundler`), tanpa langkah build; Next.js memakainya lewat `transpilePackages` di Fase 3. `update_calendar` mendapat nilai `monthly` untuk World Bank Pink Sheet. CLI memakai kode keluar 2 untuk kesalahan pemakaian dan perintah yang belum diimplementasikan, serta perintah tambahan `check` untuk memvalidasi `config/` dan `status.json` di CI.
**Konsekuensi:** tidak ada artefak `dist/` yang perlu disinkronkan; typecheck tiap paket mencakup sumber schema.

### D-19 — Tanggal data UBS Lifestyle dari endpoint grafik

**Konteks:** riset P0-07 menemukan bahwa blok "Updated" di halaman UBS Lifestyle tidak mencerminkan waktu update harga: tanggalnya dicetak server saat halaman di-cache (selalu "hari ini", juga di hari Minggu ketika harga masih data Sabtu), dan jamnya diisi JavaScript dengan jam peramban. Aturan V-06 ("tanggal di halaman = hari ini") karenanya selalu lolos dan tidak pernah mendeteksi `stale`.
**Keputusan:** scraper UBS mengambil halaman lalu `chart_interval/GOLD/7` (satu request tambahan, jeda 5 detik). `data_date` = tanggal titik terakhir grafik bila nilainya sama dengan buyback 1 g tabel tahun berjalan; selain itu `stale`. `source_updated_at` dibiarkan `null` karena sumber tidak menyediakan waktu update yang dapat dipercaya. Raw snapshot menyimpan kedua respons.
**Konsekuensi:** dua request per run (masih sesuai NFR-12). Bila endpoint grafik hilang, scraper gagal dengan `PARSE_ERROR` alih-alih diam-diam menulis data berlabel tanggal salah.

### D-20 — Pegadaian lewat `/gold/prices/table`, vendor lewat `idVendor`

**Konteks:** riset P0-08. Halaman Pegadaian (Nuxt) memuat harga dari endpoint JSON same-origin yang dapat dipanggil tanpa token. Respons memuat 10 vendor, termasuk varian (Antam Retro, UBS Disney, Batik Series, Lotus Archi) yang tidak ditampilkan di tabel halaman, dan nama vendor tidak konsisten (`"GALERI 24"` di tabel harga, `"Galeri 24"` di daftar vendor).
**Keputusan:** jalur utama `GET /gold/prices/table`; Playwright membaca DOM hanya sebagai fallback. Brand ditentukan dari `idVendor` (`00005201808001` antam, `00005201808002` ubs, `00005202003010` galeri24), bukan nama. Vendor lain diabaikan tanpa karantina — menambahkannya (mis. `antam` + `gold_bar_retro`) adalah perubahan katalog lewat PR. Gramasi dengan `hargaJual = 0` dibuang. `source_updated_at` = `idHarga` (epoch ms) dalam zona Jakarta; `date` = `tglBerlaku`.
**Konsekuensi:** satu request per run. Bila Pegadaian menambah vendor baru, pipeline tidak gagal; bila kode vendor target berubah, V-04 (≥ 5 gramasi per brand) menggagalkan run sehingga perubahan terdeteksi.

### D-21 — Cara ambil sumber makro

**Konteks:** riset P0-10 memverifikasi keempat sumber makro dari jaringan lokal; semuanya dapat diakses tanpa API key atau browser.
**Keputusan:**
- **JISDOR harian:** satu `GET` halaman BI — tabelnya sudah memuat 10 hari kerja terakhir. **Backfill:** postback ASP.NET `ButtonExport` dengan rentang tanggal → satu XLSX berisi seluruh histori sejak 20 Mei 2013. Nama field dicari berdasarkan akhiran, bukan ID web part SharePoint.
- **Frankfurter:** `v2/rates.csv` (long format) untuk backfill dan fallback harian; v1 JSON sebagai cadangan. Histori ECB untuk IDR dimulai 4 Jan 1999 (bukan Feb 1999).
- **World Bank:** URL XLSX ber-hash yang berubah tiap rilis ditemukan dari tautan di halaman Commodity Markets; kolom emas dicari lewat nama `Gold`.
- **xaus:** histori = futures GC=F (Yahoo), spot = gold-api.com; keduanya indikatif dan diberi label di UI. V-10 memakai `data_state.status` untuk histori dan `stale` untuk spot.
- **SheetJS** dipasang dari tarball CDN resmi 0.20.3, bukan registri npm (0.18.5 berkerentanan). Dependabot tidak memantau dependensi URL, jadi versinya diperiksa manual di P5-04.
**Konsekuensi:** tidak ada sumber makro yang memerlukan Playwright; workflow makro tetap ringan. Struktur HTML/XLSX BI dan World Bank bisa berubah — dilindungi tes kontrak fixture dan aturan gagal keras.

### D-22 — Detail implementasi inti pipeline (P1-01–P1-04)

**Konteks:** implementasi `validate`, `merge`, scraper UBS, dan `scrape-retail.yml` memunculkan beberapa hal yang belum dirinci DATA-MODEL/WORKFLOWS.
**Keputusan:**
- **Artifact scrape:** `run.json` berisi baris RUN tanpa hitungan insert/update/unchanged, ditambah `expected_day`, `exit_code`, `history_points`, dan metadata raw (`file`, `ext`, `fetched_at`, `sha256` isi sebelum gzip). Merge memverifikasi sha256 dan gagal keras bila tidak cocok.
- **Raw UBS:** satu file JSON `{ tables, chart }` — semua blok `<table>` halaman + respons grafik apa adanya (±1 KB gzip, bukan halaman 188 KB). Bila halaman tidak memuat tabel, seluruh halaman ikut disimpan (`page`) untuk diagnosis.
- **"Tahun berjalan" UBS** (V-04, D-19) = tahun produksi **terbaru** di tabel, bukan tahun kalender, agar awal Januari (tabel masih "Tahun 2026") tidak gagal.
- **`stale` tidak menulis baris** (WORKFLOWS §5) dan tidak menambah `consecutive_failures`; hanya `failed` yang menambah. `stale` di hari yang diharapkan tetap merah (kode 3) dan dicoba lagi di slot retry.
- **V-01** juga menolak kunci utama ganda dalam satu hasil parse.
- **RUN idempoten:** merge ulang artifact dengan `run_id` + `source` yang sama tidak menambah atau menimpa baris RUN; bersama aturan nilai (D-14), merge 2× = tanpa diff Git.
- **File karantina:** `{date}-{run_id}.json`; bila satu run menahan baris karena lebih dari satu alasan, satu file per alasan dengan akhiran `-{reason_code}`.
- **`plan` manual** boleh menjalankan sumber nonaktif bila disebut eksplisit di input `sources` (untuk uji); daftar kosong = hanya sumber aktif.
- **Notifikasi bertahap:** `notify` sementara hanya menulis step summary; Telegram dan Issue menyusul di P1-05.
**Konsekuensi:** `ubslifestyle` diaktifkan (`parser_version 1.0.0`) sehingga pengumpulan data mulai sebelum Pegadaian dan Logam Mulia selesai.

### D-23 — Scraper Pegadaian (P1-07)

**Konteks:** implementasi P1-07 dan uji nyata Senin 26 Okt 09.43 WIB, yang menunjukkan harga bertanggal Minggu sudah terbit sejak Sabtu malam (TECH-SPEC §5.2).
**Keputusan:**
- `update_calendar` Pegadaian tetap **`daily`**: data Sabtu yang masih tampil di hari Minggu dianggap basi.
- `tglBerlaku` berbeda antar tiga brand target → parser melempar `VALIDATION_FAILED` (run `failed`, dicoba lagi di slot retry), bukan `stale`.
- `hargaBeli` disimpan sebagai `buyback_price` hanya bila berisi angka > 0. Saat ini selalu `null` (Q-1, D-07).
- Raw = respons JSON utuh (±1,5 KB gzip).
- **Fallback Playwright (DOM) ditunda:** belum ada fixture DOM untuk diuji, dan endpoint JSON stabil dari runner AS (P0-11). Dibuat bila endpoint berubah atau diblokir; sampai saat itu kegagalan endpoint = `failed`.
- Jumlah vendor yang diabaikan tidak dicatat di RUN karena skema RUN tidak punya kolomnya; vendor baru tetap bisa dilihat di raw snapshot.
**Konsekuensi:** `pegadaian` diaktifkan (`parser_version 1.0.0`). Slot primary 10.25 WIB bisa jatuh tepat saat periode II diterbitkan (±10.18–10.35 WIB); bila sering `failed` karena tanggal campur, geser jadwal di P1-11. *Jadwal diganti oleh D-25: Pegadaian dijalankan di jendela malam.*

### D-24 — Logam Mulia versi baru: tidak di-scrape, harga-emas.org belum dipakai

**Konteks:** 26 Okt 2026 logammulia.com kembali sebagai aplikasi baru (TECH-SPEC §5.3): API terenkripsi, dan Akamai menolak browser otomatis tanpa penyamaran ("Access Denied" untuk Playwright biasa dan `curl` dengan User-Agent proyek). Satu-satunya cara masuk adalah plugin stealth, yang tujuannya menyamarkan otomasi.
**Keputusan:**
- Proyek **tidak** menembus proteksi bot (stealth, User-Agent palsu, rotasi IP, penyelesai tantangan) dan **tidak** membongkar enkripsi API. Ini menggantikan bagian "Playwright + stealth" di D-06. `logammulia` tetap nonaktif; P1-06 tertahan sampai ada akses resmi (mis. izin atau feed dari Antam).
- Bila akses resmi tersedia: `sell_price` = **Harga Dasar** (tanpa PPh 0,25%, yang bergantung status NPWP pembeli); histori sejak 2010/2015 **tidak** diambil lagi (situs baru maks. 6 bulan) — kriteria Fase 1 "histori sejak 2010" dicabut.
- **harga-emas.org dievaluasi dan belum dipakai** sebagai sumber sekunder: kolom Antam mencampur produk (0,5 g & 1 g = Gift Series, 10 g = Batik Seri III), label tanggal tidak sesuai angka, tidak ada buyback per hari di histori, dan histori berhenti 11 Okt 2026 dengan hari tanpa kolom Antam (fixture `apps/scraper/test/fixtures/hargaemas/`). D-06 tetap: tidak ada sumber pengganti.
**Konsekuensi:** seri Antam LM kosong sejak awal; G1 memakai jalur "celah tercatat" untuk Logam Mulia. Harga Antam dari Pegadaian tetap terkumpul sebagai seri tersendiri (bukan pengganti). Nilai ulang harga-emas.org bila pemetaan produknya diperbaiki.

### D-25 — Pegadaian di jendela malam `scrape-retail`

**Konteks:** run terjadwal Senin 26 Okt 16.08 WIB gagal `stale` (`tglBerlaku` 25 Okt). Field `timestamp` per vendor di `/gold/prices/table` ternyata waktu **snapshot harian**: tiga pengamatan (24, 25, 26 Okt) semuanya 18.32.05 WIB. Snapshot hari D hanya memuat harga ber-`tglBerlaku` D, walau harga itu sudah dibuat sebelumnya (harga Senin dibuat Minggu 18.19 WIB; periode II 24 Okt dibuat 10.18–10.35 WIB). Akibatnya slot 10.25 dan 13.25 WIB selalu membaca harga kemarin, dan Pegadaian `stale` setiap hari (TECH-SPEC §5.2).
**Keputusan:**
- Field baru `schedule_window` di `config/sources.yml` (`day` default, `evening`). Pegadaian = `evening`.
- `scrape-retail.yml` menambah cron `5 12 * * *` (19.05 WIB, slot `primary`) dan `5 14 * * *` (21.05 WIB, slot `retry`) untuk jendela `evening`; cron siang hanya menjalankan sumber `day`. Pemetaan cron → slot + jendela ada di `SCHEDULES` (`pipeline/plan.ts`), dan tes memastikan isinya sama dengan YAML.
- Run manual tanpa daftar sumber melewati sumber `evening` sebelum 18.45 WIB; sumber yang disebut eksplisit tetap dijalankan.
- Alternatif ditolak: tetap di slot siang dan menerima `tglBerlaku` = kemarin. Datanya tetap benar per tanggal, tetapi harga hari D baru tercatat D+1 dan aturan stale butuh pengecualian lag khusus Pegadaian.
**Konsekuensi:** NFR-02 Pegadaian menjadi ≤ 21.30 WIB. Perubahan harga dalam sehari (periode II) hanya terlihat lewat snapshot malam, jadi slot retry tidak lagi menangkap revisi intraday. Tanggal campur antar brand kecil kemungkinannya (satu snapshot untuk semua vendor), tetapi aturan `VALIDATION_FAILED` dari D-23 tetap berlaku. `freshness.yml` (Fase 5) dijadwalkan setelah slot retry malam. Bila jam snapshot bergeser, ubah cron dan `EVENING_FROM` bersama-sama.
**Catatan tampilan (1 Nov 2026):** jam snapshot ±18.32 hanya menentukan jadwal scrape. `source_updated_at` Pegadaian diisi waktu entri harga dibuat (`idHarga` untuk batangan, `id` untuk Tabungan Emas; ±10.06–10.30 WIB pada periode II), jadi web menampilkannya sebagai "harga terbit …", bukan jam snapshot (`lib/source-stamp.ts`, P3-09).

### D-26 — Logam Mulia lewat Playwright + stealth (menggantikan sebagian D-24)

**Konteks:** 26 Okt 2026 pemilik proyek memutuskan seri Antam LM harus terisi otomatis dengan sumber logammulia.com, setelah membandingkan opsi (impor semi-manual dari browser, akses resmi Antam, stealth) beserta risikonya: blokir Akamai, ToS Antam, UU ITE Pasal 30, dan kebijakan GitHub. Prototipe stealth membuka `/harga-emas` dengan HTTP 200 dari IP rumah.
**Keputusan:**
- Bagian D-24 "tidak menembus proteksi bot" **dicabut untuk Logam Mulia saja**: `logammulia.ts` memakai `playwright-extra` + plugin stealth, headless, satu halaman per run (cron `day` 10.25 & 13.25 WIB). Tidak ada rotasi IP, penyelesai CAPTCHA/tantangan, atau retry agresif. Halaman tantangan/"Access Denied" → `BLOCKED` dan run berhenti.
- Enkripsi API `api.logammulia.com` **tetap tidak dibongkar**. Yang dibaca hanya hasil tampilan aplikasi: teks halaman (tabel Emas Batangan) dan seri grafik ApexCharts (`Apex._chartInstances`) setelah tab "Harga Jual" diklik.
- Data: 12 gramasi 0,5–1.000 g, `sell_price` = Harga Dasar (D-24), `buyback_price` hanya 1 g dari grafik "Harga Jual" (titik terakhir hari itu), `location = jakarta` (butik default Jakarta Ekspedisi; butik lain = `PARSE_ERROR`). `data_date` dan `source_updated_at` dari "Terakhir diperbarui". Bila titik grafik 1 g hari itu ≠ tabel → `stale` dan buyback dikosongkan (pola D-19).
- V-07 (histori) dihapus; Logam Mulia memakai V-06 seperti sumber ritel lain. V-04 = 12 gramasi.
**Konsekuensi:** risiko tercatat dan diterima pemilik proyek: stealth bisa berhenti lolos kapan saja (paling mungkin dari IP datacenter GitHub Actions; fallback = self-hosted runner atau opsi impor dari browser), dan akses ini melanggar maksud proteksi situs. Backfill 6 bulan buyback/jual 1 g dari grafik (rentang "6 Bulan") jadi kandidat P1-09. Bila Antam menyediakan akses resmi, ganti `fetchRaw` dan kembali ke D-24.

### D-27 — Tanggal sasaran dari jadwal cron, bukan jam runner

**Konteks:** 26 Okt 2026 semua run terjadwal `scrape-retail` terlambat 5,7–6,9 jam (cron 10.25 → 16.08, 13.25 → 20.17, 19.05 → 01.35, 21.05 → 02.47 WIB). Kedua slot malam berjalan setelah tanggal WIB berganti, sehingga snapshot Pegadaian bertanggal 26 Okt dinilai terhadap "hari ini" 27 Okt: `stale`, 30 baris ditolak, dan harga Pegadaian 26 Okt hilang permanen.
**Keputusan:**
- `plan` menghitung **tanggal sasaran** (`targetDate`): untuk run terjadwal, tanggal Jakarta dari kemunculan cron terakhir ≤ waktu run; untuk run manual, tanggal sekarang. Output `date` diteruskan ke `scrape --date` (V-06, kalender hari diharapkan) dan `merge --date` (pesan commit).
- `doneToday` memakai `last_data_date` = tanggal sasaran, bukan tanggal `last_success_at`, agar retry yang terlambat tidak mengulang sumber yang sudah sukses untuk tanggal slot.
- CLI menolak `--date` selain hari ini atau kemarin (WIB).
- Alternatif ditunda: pemicu eksternal (mis. layanan cron yang memanggil `workflow_dispatch`) untuk ketepatan waktu. Dievaluasi selama observasi P1-11 bila keterlambatan berjam-jam terus terjadi.
**Konsekuensi:** run yang terlambat sampai lewat tengah malam tetap mengambil data tanggal slot selama sumber masih menampilkannya. Bila sumber sudah berganti ke tanggal berikutnya (mis. Pegadaian menerbitkan periode I hari berikutnya), hasilnya `stale` dan tanggal itu tetap hilang; satu-satunya mitigasi adalah run tepat waktu. Run tetap dicatat di `runs/{yyyy}.jsonl` menurut `started_at`.

### D-28 — Backfill UBS: buyback 1 g dari grafik sebagai seri `variant = ''`

**Konteks:** P1-09 (FR-08). Endpoint grafik UBS (`chart_interval/GOLD/{hari}`, TECH-SPEC §5.1) memuat seluruh histori buyback 1 g sejak 20 Nov 2023, tanpa tahun produksi dan tanpa harga beli. Uji nyata 31 Okt 2026: 549 titik (20 Nov 2023 → 31 Okt 2026); celah terpanjang 79 hari (21 Jun → 8 Sep 2025), lalu dua celah ±33 hari di 2024. Hanya satu perubahan antartitik > 8%: +10,1% yang melewati celah 13 Mar → 15 Apr 2024. Puncak 3.015.000 pada 29 Jan 2026 (+7,1% lalu −6,7% esok harinya).
**Keputusan:**
- Diambil sebagai baris `brand ubs`, `weight_g 1`, **`variant = ''`** (tahun produksi tidak diketahui), `sell_price = null`, `buyback_price = a`, `origin = backfill`. Seri ini sengaja terpisah dari seri harian `variant = YYYY`: backfill tidak pernah menimpa atau merevisi baris scrape, dan tampilan (Fase 3) menyambungkan kedua seri secara eksplisit.
- Tanggal yang sudah punya baris 1 g hasil scrape harian (tahun apa pun) dibuang (`select` di job backfill), agar tidak ada dua seri 1 g di tanggal yang sama.
- Alternatif ditolak: mengisi `variant` dengan tahun produksi terbaru pada tanggal itu. Asumsinya tidak bisa diverifikasi dari sumber, dan baris itu akan bercampur dengan seri harian.
- Histori 6 bulan Logam Mulia dari grafik (D-26) tidak termasuk P1-09: butuh interaksi Playwright terpisah dan menambah risiko blokir. Dicatat sebagai kandidat lanjutan.
**Konsekuensi:** seri 1 g UBS punya histori ±3 tahun sebelum 26 Okt 2026, dengan celah sesuai sumber (tidak diinterpolasi). Puncak 29 Jan 2026 lolos validasi (< 10%) dan dibiarkan apa adanya; bila kelak terbukti salah, perbaiki lewat REVISION `manual`.

### D-29 — Histori Antam LM 1 g sejak 2010 dari arsip scraping

**Konteks:** situs logammulia.com versi baru membatasi grafik ke 6 bulan (D-24), jadi histori panjang tidak bisa diambil lagi dari situs. Ada arsip hasil scraping endpoint lama logammulia.com, dari masa sebelum pembatasan itu: harga dasar 1 g sejak 4 Jan 2010 dan buyback 1 g sejak 25 Nov 2015, sampai 23 Okt 2026. Pemilik arsip memberi izin pemakaian dan meminta tidak disebut.
**Pemeriksaan (31 Okt 2026):** nilai arsip 19–23 Okt 2026 sama persis dengan grafik situs di raw kita, untuk jual maupun buyback. Stempel waktu arsip adalah jam dinding WIB yang tersimpan seolah-olah UTC; titik sebelum 2016 hanya berisi tanggal. Hanya satu perubahan harga dasar antartanggal > 8%: −8,3% pada 30→31 Jan 2026, sejalan dengan lonjakan akhir Januari di data UBS.
**Keputusan:**
- Job backfill lokal `logammulia-archive` (`--input` = folder berisi `antam_sell.json` dan `antam_buy.json`). Job ini tidak muncul di `backfill.yml`, agar lokasi arsip tidak tercatat di kode atau log Actions publik. Diimpor dari terminal, dengan `run_id` `local-…`.
- Baris: `antam`, `gold_bar`, `variant = ''`, `weight_g 1`, `location jakarta`, `origin = backfill`, `parser_version logammulia-archive@1.0.0`. Tanggal = tanggal UTC dari stempel. Titik terakhir per tanggal dipakai. `source_updated_at` = jam stempel +07:00, atau kosong bila hanya tanggal. `buyback_price` kosong sebelum Nov 2015.
- Tanggal yang sudah di-scrape harian dibuang (sama seperti D-28). Arsip berakhir 23 Okt, jadi tidak ada tumpang tindih.
- Raw arsip disimpan di `data/raw/logammulia/` seperti backfill lain.
**Konsekuensi:** kriteria Fase 1 "histori jual sejak 2010 dan buyback sejak 2015" yang dicabut di D-24 terpenuhi kembali untuk 1 g. Hasil impor: 5.086 baris (2010–2026), 0 revisi, 0 karantina. Celah 24–25 Okt 2026 (antara akhir arsip dan scrape harian pertama) tetap ada. Gramasi selain 1 g tetap hanya mulai 26 Okt 2026.

### D-30 — Pegadaian Tabungan Emas masuk cakupan

**Konteks:** buyback emas batangan Pegadaian tidak tersedia (Q-1, D-07), sedangkan Tabungan Emas punya harga jual dan buyback harian serta histori 360 hari. Pemilik proyek memutuskan produk ini penting dan harus ikut dikumpulkan, lengkap dengan backfill-nya (31 Okt 2026). Cakupan Pegadaian lain tetap: vendor tambahan (Retro, Lotus, Disney, Batik, …) tidak diambil.
**Keputusan:**
- Brand baru `pegadaian` (produk milik Pegadaian sendiri), produk `gold_savings`, `weight_g 0.01`. Harga disimpan per 0,01 g persis seperti sumber; konversi per gram dilakukan saat menghitung metrik turunan, bukan di data.
- Scraper harian Pegadaian (`pegadaian@1.1.0`) mengambil Tabungan Emas di run yang sama dengan tabel batangan (jendela `evening`). Kegagalan salah satu endpoint menggagalkan sumber (atomik, D-15). Baris Tabungan Emas memakai `tglBerlaku`-nya sendiri.
- Histori lewat job backfill `pegadaian-savings` (`backfill.yml`): grafik 360 hari, `jual` → `sell_price`, `beli` → `buyback_price`. Job ini juga bisa dijalankan ulang kapan saja untuk menambal hari yang terlewat (grafik selalu memuat 360 hari terakhir); nilai yang sama tidak disentuh, nilai berbeda dicatat sebagai REVISION.
- Alternatif ditolak: menyimpan harga per gram (×100). Mengubah satuan sumber menyulitkan audit terhadap raw.
**Konsekuensi:** Pegadaian kini punya buyback (khusus Tabungan Emas) dan spread harian. Kode yang membandingkan harga lintas produk wajib membagi dengan `weight_g`. V-04 tetap hanya menghitung tiga brand batangan.


### D-31 — Detail resolusi frekuensi di `derive.ts`

**Konteks:** P2-11. DATA-MODEL §6.3 menetapkan urutan D ≥ 80% → M → A, tetapi belum menyebut hari kerja mana yang dihitung, kapan rata-rata `M` cukup untuk satu tahun, dan bagaimana periode berjalan diperlakukan.
**Keputusan:**
- "Hari kerja" untuk cakupan `D` = Senin–Jumat, tanpa mengurangi libur. Seri makro mengikuti kalender pasar yang berbeda (London, Frankfurt, Jakarta); libur JISDOR (±15 hari/tahun) hanya menurunkan cakupan ±6%, masih di atas ambang. Titik akhir pekan ikut dirata-ratakan, tetapi tidak menambah cakupan.
- Agregat tahunan dari `M` dipakai bila bulan yang ada ≥ 80% bulan periode itu; selain itu jatuh ke `A`. Agregat bulanan memakai baris `M` bulan itu, lalu nilai `A` tahunnya.
- Tingkat dicoba per frekuensi lebih dulu, lalu per seri menurut `precedence`: D JISDOR → D ECB → M → A tahunan. Jadi 2013 (JISDOR mulai 20 Mei) memakai ECB harian.
- Periode berjalan dipotong di `until` (default: tanggal terakhir yang diwakili data; baris `M`/`A` mewakili sampai akhir bulan/tahunnya), sehingga tahun berjalan dinilai terhadap hari kerja yang sudah lewat.
- Join kurs harian hanya memakai baris `D`; nilai tahunan tidak pernah dipasangkan dengan tanggal emas harian.
**Konsekuensi:** setiap titik agregat membawa `series`, `frequency`, `points`, dan `coverage` untuk tooltip (FR-32). Aturan ini tidak mengubah data, hanya cara build menghitung.

### D-32 — Job backfill makro dan pembulatan `usd_idr_ecb`

**Konteks:** P2-08 adalah job backfill makro pertama. Kerangka backfill (P1-13) hanya mengenal baris harga, sementara validasi dan merge baris makro baru dibuat di P2-01/P2-02. Kurs ECB adalah hasil bagi dua kurs (EUR/IDR ÷ EUR/USD), sehingga desimalnya panjang.
**Keputusan:**
- Kontrak job dipisah: `PriceBackfillJob` (job yang sudah ada, `kind` opsional `prices`) dan `MacroBackfillJob` (`kind: 'macro'`, `series`, `source` penyedia, `parse` → `MacroRow`). Job `ecb` sudah terdaftar, tetapi `backfill --job ecb` keluar dengan kode 2 dan menyebut P2-01/P2-02 sampai pipeline makro ada. Dengan begitu tidak ada kode run harian yang berubah selama observasi G1.
- `usd_idr_ecb` dibulatkan **2 desimal**. EUR/USD dari ECB hanya 4 desimal (presisi relatif ±1e-4, ±2 Rp), jadi angka di belakang sen adalah presisi semu.
- Tanggal yang kehilangan salah satu kuotasi IDR/USD, kuotasi ganda, atau header yang berubah menggagalkan run (`PARSE_ERROR`), alih-alih menulis seri berlubang diam-diam.
**Konsekuensi:** uji ke endpoint asli (1 Nov 2026): satu respons ±380 KB, 7.126 tanggal (4 Jan 1999 → 30 Okt 2026, ±255 per tahun, cukup untuk ambang 80% di D-31), nilai 6.614–18.176 Rp/US$.

### D-33 — Kurs tahunan 1996–1998 dari World Bank WDI (menjawab Q-3)

**Konteks:** P2-10. Histori harian ECB baru dimulai 4 Jan 1999 dan JISDOR 20 Mei 2013, sehingga kurs 1996–1998 butuh sumber tahunan resmi. TECH-SPEC §5.6 semula menyebut "file statis terverifikasi".
**Keputusan:**
- Sumber: World Bank WDI indikator `PA.NUS.FCRF` (*Official exchange rate, LCU per US$, period average*; data IMF International Financial Statistics), diambil lewat API publik `api.worldbank.org/v2` tanpa key. API dipakai, bukan file statis: nilainya bisa diaudit lewat raw, dan bila World Bank merevisinya, perbedaannya tercatat sebagai REVISION.
- Nilai (WDI `lastupdated` 2026-10-08, dibulatkan 2 desimal, D-32): **1996 = 2.342,30 · 1997 = 2.909,38 · 1998 = 10.013,62** Rp/US$, frekuensi `A`, tanggal 1 Januari, `source = wdi`.
- Verifikasi silang, 1 Nov 2026:
  - **OECD MEI** (`DF_FINMARK`, `IDN.A.CC`, rata-rata kurs spot) = 2.327,09 / 2.883,51 / 10.249,23, selisih −0,6% / −0,9% / +2,4%. Selisih 1998 terbesar karena tahun itu rupiah bergerak ±7.000 → ±16.000 → ±8.000, sehingga metode rata-rata (harian vs bulanan) sangat berpengaruh.
  - **Sambungan 1999**: rata-rata 259 hari ECB (`usd_idr_ecb`) = 7.849,92, sedangkan WDI 1999 = 7.855,15 (−0,07%) dan OECD = 7.848,94 (+0,01%). Pergantian seri `annual` → `ecb` di awal 1999 tidak menimbulkan lompatan.
- Yang tidak dipakai: IMF IFS langsung (host `dataservices.imf.org` tidak dapat di-resolve, portal IMF sudah dipindah) dan FRED (timeout dari jaringan lokal).
**Konsekuensi:** Q-3 terjawab. Agregat tahunan `usd_idr` 1996–1998 memakai tingkat `A` (D-31) dan tooltip menyebut WDI. Grafik kelipatan dengan tahun dasar 1996 bergantung pada nilai 2.342,30. Memakai OECD sebagai gantinya akan menggeser kelipatan kurs sekitar +0,7%, masih dalam toleransi cek silang G2.

### D-34 — Tampilan web mengikuti mockup

**Konteks:** 1 Nov 2026 mockup tujuh halaman web dibuat dan disimpan di `mockup/` (acuan visual Fase 3–4), dengan dua masukan pemilik proyek: Tabungan Emas Pegadaian (D-30) ikut tampil sebagai pelengkap emas fisik, dan halaman Data cukup berisi unduhan.
**Keputusan:**
- **Tabungan Emas di web:** kartu tersendiri di Hari ini (harga per gram = harga per 0,01 g ÷ `weight_g`, harga asli per 0,01 g tetap ditampilkan), filter Semua / Emas fisik / Tabungan emas, tab di tabel gramasi (harga linear terhadap berat), seri di Explorer, garis spread % di Spread, garis dan baris di Bandingkan, opsi sumber di Kalkulator.
- **Halaman Data** hanya berisi kartu unduhan per seri dengan *data terakhir* (tanggal/jam, nilai terakhir, umur). Kamus kolom dan status sumber tidak ditampilkan di web (status sumber masuk halaman Kualitas data, FR-36); dokumentasi API statis pindah ke README repo (P4-10).
- **Warna arah harga:** hijau = naik, merah = turun (konvensi pasar Indonesia), selalu disertai ▲/▼ dan tanda +/−. Warna tidak menilai baik/buruk, kecuali untung/rugi di Kalkulator; spread memakai warna aksen netral.
- Mockup mengatur tampilan; bila bertentangan dengan PRD, DATA-MODEL, atau DECISIONS, dokumen-dokumen itu yang berlaku.
**Konsekuensi:** FR-20, FR-23, FR-30, P3-05, P3-08, P4-05, P4-10 diperbarui. Token desain dan pemetaan mockup → data ada di `mockup/README.md`.

### D-35 — Validasi dan merge baris makro

**Konteks:** P2-01 dan P2-02. V-08/V-09 (TECH-SPEC §7) menyebut batas "per hari", tetapi seri makro punya frekuensi `D`, `M`, `A`; backfill makro (D-32) menulis histori panjang yang memang memuat lonjakan besar; `ScraperId` tidak memuat `ecb` dan `wdi`.
**Keputusan:**
- **V-08/V-09 hanya baris `D`.** Rata-rata bulanan/tahunan wajar bergerak jauh antarperiode (kurs 1997 → 1998 +244%); `M`/`A` hanya lolos V-01. Baris `D` dibandingkan dengan nilai diterima terakhir seri yang sama (data di CSV dan baris batch yang lolos), berapa pun jarak harinya, seperti V-05. Baris yang melompat tidak menjadi pembanding, jadi satu lonjakan tidak menahan hari sesudahnya sedangkan pergeseran level permanen menahan semua hari berikutnya sampai disetujui. Batas tepat (+5% / +8%) lolos.
- **Backfill makro hanya V-01** (plus seri/penyedia baris harus sama dengan job), sama seperti backfill harga: V-05/V-08/V-09/V-11 tidak berlaku, diff dry run menggantikan tinjauannya.
- **V-10** adalah fungsi murni `checkXausFresh({ historyStatus, spotStale })` → `STALE_SOURCE` tingkat run, dipanggil scraper xaus (P2-03).
- **Artifact makro:** `run.json` mendapat `kind: 'macro'` (kosong = harga, artifact lama tidak berubah); `rows.json`/`held.json` berisi baris makro; `spot.json` opsional ditimpa merge ke `data/macro/spot.json` (divalidasi `SpotSnapshot`).
- **`run.source` job backfill makro = modul scraper pemilik seri** (`MacroBackfillJob.scraper`): worldbank → `worldbank`, jisdor/ecb/annual-fx → `jisdor`. Raw, karantina, dan RUN memakai nama itu; `ecb`/`wdi` tetap hanya nilai kolom `source` CSV.
- **Raw makro:** ekstensi `csv` dan `xlsx`; XLSX (dibawa base64 di `RawPayload`) disimpan sebagai byte aslinya, sha256 dihitung atas byte itu.
- **Nilai makro dibandingkan dalam bentuk CSV** (maks. 6 desimal) untuk klasifikasi unchanged/update dan `REVISION`.
**Konsekuensi:** `backfill --job {worldbank,ecb,jisdor,annual-fx}` tidak lagi ditolak CLI. Karantina makro berlokasi di `data/quarantine/{xaus|jisdor|worldbank}/` dan `approve` memakai aturan yang sama dengan harga.

### D-36 — Scrape makro harian: fallback JISDOR, spot, dan World Bank bulanan

**Konteks:** P2-03–P2-05. Pipeline `scrape` semula hanya mengenal baris harga; `plan` tidak tahu data makro; dari mesin lokal koneksi TCP ke bi.go.id ±19,5 detik (batas connect `fetch` Node 10 detik), dari runner GitHub normal.
**Keputusan:**
- **Fallback JISDOR di dalam modul `jisdor`**, bukan job terpisah: bila `GET` BI gagal setelah 3 percobaan `fetchOk` (jaringan, connect timeout, HTTP ≠ 200, blokir), diambil Frankfurter 14 hari terakhir (URL dan parser `backfill/ecb.ts`) dan ditulis ke `usd_idr_ecb`. Run tetap `success` (artifact bersumber `jisdor`), dengan alasan di `error_message`; raw menyimpan CSV dan alasannya. Halaman terbaca tanpa tabel atau header berubah = `PARSE_ERROR`, tanpa fallback (perubahan sumber harus terlihat). Timeout global tidak dinaikkan; `UND_ERR_CONNECT_TIMEOUT` dipetakan ke `FETCH_TIMEOUT`.
- **Jendela xaus** = penutupan dengan `hari ini − 10 ≤ d < hari ini` (hari kalender; tanggal sasaran dari `ctx.date`, D-27), dibawa di raw agar `parse` tetap murni. V-10 dipanggil di `parse`: histori tidak `fresh` atau spot `stale` menggagalkan seluruh run (`STALE_SOURCE`).
- **`spot.json`** dibangun pipeline: nilai emas dari `parse`, kurs dari baris `usd_idr_jisdor`/`usd_idr_ecb` terbaru di `data/macro/` saat scrape (tanggal terbaru menang, JISDOR bila sama). JISDOR hari yang sama baru masuk di merge berikutnya, jadi spot bisa tertinggal satu hari kerja kurs.
- **World Bank** memakai ulang job backfill P2-06 (fetch + parse), tetapi hanya 3 bulan terakhir yang di-upsert (bulan terbaru + revisi dua bulan sebelumnya) agar rilis bulanan tidak merevisi ratusan baris dan memicu V-11. `plan` memilihnya bila tanggal sasaran ≥ 5 dan baris `M` bulan lalu belum ada; `--sources worldbank` eksplisit melewati aturan.
- **`targetDate`** (D-27) kini memahami cron `M H * * D` dengan hari-minggu (`1-5`): kemunculan terakhir ≤ waktu run yang jatuh di hari itu.
**Konsekuensi:** Telegram dari `notify` masih berjudul `scrape-retail` (perbaikan kosmetik tertunda). Status `stale` tidak dipakai untuk makro; keterlambatan data ditangkap `freshness.yml`.

### D-37 — Cek silang makro: titik akhir, Rp/gram 1996 turunan, dan proksi bulanan

**Konteks:** P2-07 dan P2-12 (G2). Grafik referensi (×80 / ×10,3 / ×7,7 per 23 Okt 2026) tidak cocok dengan rata-rata tahunan 2026 berjalan (×86,6 / ×11,6 / ×7,5), dan data Rp/gram hanya ada sejak 2010 (Antam).
**Keputusan:**
- **Referensi = ujung kanan grafik:** `check-macro` melaporkan dua pembanding terhadap rata-rata 1996 yang sama — rata-rata 2026 berjalan (resolusi frekuensi §6.3) dan titik harian terakhir ≤ 23 Okt (emas D × kurs as-of). Hanya yang kedua yang dicocokkan dengan ×80 / ×10,3 / ×7,7; selisih rata-rata berjalan dijelaskan, bukan dianggap galat.
- **Rp/gram 1996 diturunkan per bulan** (`xau_usd_oz` bulanan × kurs bulanan, lalu rata-rata), bukan dari hasil kali dua rata-rata tahunan, supaya identitas Rp/gram ≈ US$/oz × kurs benar-benar diuji (sisa 0,24%) dan bukan benar secara konstruksi.
- **Premi Antam sebelum histori harian xaus (2021-11)** memakai proksi: emas `M` bulan itu × kurs as-of hari sebelumnya, ditandai `basis M` di laporan; setelah itu `derive.premiumAt` (penutupan < tanggal harga).
- **Backfill xaus** memakai ulang `parseHistory`/`closingRows` milik scraper harian dan tidak mengambil spot; jendela 10 hari tidak berlaku, seluruh penutupan sampai kemarin ditulis. Kunci baris yang sama membuat tumpang tindih dengan scrape harian menjadi unchanged/update, tidak ganda.
**Konsekuensi:** `check-macro` perlu dijalankan ulang setelah backfill xaus ter-commit agar [2b] dan premi harian memakai data repo. Skrip tinggal di `apps/scraper/scripts/` (tsconfig dan dependensi sudah ada), bukan `scripts/` di akar yang belum punya paket.

### D-38 — Premi Antam bulanan 2010–2021 di halaman Bandingkan

**Konteks:** P4-09 / FR-33 meminta grafik premi Antam vs spot sejak 2010, tetapi spot harian (xaus) baru ada sejak 6 Nov 2021. Histori Antam LM 1 g sejak Jan 2010 (D-29) dan `xau_usd_oz` bulanan sejak 1996 sudah ada.
**Keputusan:**
- `derived/premium-antam.json` mendapat bagian `monthly` (`[bulan, premi %, frekuensi emas, jumlah hari Antam]`) untuk bulan-bulan **sebelum bulan** titik harian pertama: rata-rata harga Antam 1 g sebulan ÷ Rp/gram spot bulanan − 1, dengan emas dan kurs bulanan dari `aggregate` (resolusi D → M → A, DATA-MODEL §6.3) — rumus yang sama dengan `annual.json`.
- Berbeda dari proksi `check-macro` (D-37, emas `M` × kurs as-of per hari): di web dipakai rata-rata bulanan di kedua sisi supaya satu titik per bulan dan konsisten dengan agregat tahunan. Keduanya hanya estimasi tren.
- Grafik memisahkan dua resolusi: garis tipis tanpa area = bulanan, garis dengan area = harian; tooltip bulanan menyebut jumlah hari harga Antam dan frekuensi emas. Angka "Hari ini", rata-rata, terendah, dan tertinggi tetap dari data harian saja.
**Konsekuensi:** Premi tampil Jan 2010 → kini (142 titik bulanan + harian), file ±67 KB. Bila kelak tersedia spot harian sebelum 2021, bagian `monthly` menyusut otomatis karena dipotong di bulan titik harian pertama.

### D-39 — Kalkulator: buyback Logam Mulia per gram untuk semua ukuran keping

**Konteks:** P4-06. Data buyback Logam Mulia hanya berisi baris 1 g (sejak Nov 2015, D-29), sehingga pembelian Antam LM selain 1 g tidak punya tempat jual di Kalkulator. Logam Mulia menetapkan satu harga buyback per gram yang berlaku untuk semua ukuran keping (dikonfirmasi pemilik proyek, 8 Nov 2026).
**Keputusan:** sumber di `BUYBACK_PER_GRAM` (`lm-antam`) memakai buyback berat itu sendiri bila ada, jika tidak buyback 1 g × berat (`sellOption`, `perGram: true`). Sumber lain tetap ketat: hanya buyback yang tercatat untuk berat itu. UI menyebut "harga buyback per gram (baris 1 g) × berat" di catatan sumber.
**Konsekuensi:** Antam LM 0,5 g – 1.000 g bisa dihitung untung/ruginya terhadap buyback LM. Pembelian Antam di Pegadaian juga bisa dijual ke buyback LM untuk semua berat. Tidak ada perubahan data atau build; aturan hanya di `apps/web/lib/kalkulator.ts`.

### D-40 — Coba ulang otomatis Logam Mulia saat diblokir (mengubah sebagian D-26)

**Konteks:** 8 Nov 2026 Akamai menolak tiga runner GitHub Actions berturut-turut (westus3, westus2, slot retry) dengan HTTP 403 `BLOCKED`. Padahal 26 Okt–7 Nov run dari region lain lolos, dan dari IP rumah tetap HTTP 200. Tiap run mendapat runner dan IP Azure acak, sehingga run baru punya peluang lolos. Data 8 Nov ditambal dengan scrape + merge lokal (`local-20261108133821`).
**Keputusan:**
- Workflow baru `retry-logammulia.yml` (WORKFLOWS §3.9): setelah run **terjadwal** `scrape-retail` gagal untuk `logammulia` dengan `BLOCKED`/`FETCH_HTTP`/`FETCH_TIMEOUT`/`UNKNOWN`, workflow ini memicu `scrape-retail` (`sources=logammulia`) dengan jeda 30 menit, paling banyak 3 run manual per tanggal WIB (termasuk run manual pemilik).
- Batasan D-26 "tanpa retry agresif" dilonggarkan menjadi batas di atas: tetap satu halaman per run, tanpa rotasi IP/proxy, tanpa penyelesai tantangan. `PARSE_ERROR` dan kegagalan validasi tidak dicoba ulang.
- Sumber lain tidak ikut; mereka tetap memakai slot primary/retry biasa.
**Konsekuensi:** paling banyak 5 permintaan ke logammulia.com per hari (2 slot + 3 coba ulang). Tiap percobaan gagal tetap mengirim Telegram dan memperbarui Issue `pipeline-failure`. Bila blokir mencakup seluruh IP Azure, coba ulang tidak membantu; fallback tetap self-hosted runner atau tambal lokal (D-26).

### D-41 — Slot malam terlewat lewat tengah malam: `stale` tanpa alarm (melengkapi D-27)

**Konteks:** 10 Nov 2026 kedua slot malam `scrape-retail` terlambat ±7 jam (19.05 → 02.34, 21.05 → 03.43 WIB 11 Nov). Sesuai D-27 keduanya menyasar 10 Nov, tetapi Pegadaian sudah menampilkan 11 Nov, sehingga V-06 menghasilkan `stale` kode 3: job merah, Telegram dan Issue `pipeline-failure` dibuka, padahal sumbernya sehat dan snapshot 10 Nov memang tidak bisa diambil lagi (kejadian yang sama dengan 26 Okt).
**Keputusan:**
- `scrape` menandai **slot terlewat** bila `stale`, tanggal data > tanggal sasaran, dan tanggal WIB saat run > tanggal sasaran (`missedSlot`). Status tetap `stale` (tidak ada baris yang ditulis), `error_message` ditambah keterangan "terlewat", tetapi kode keluar **0**.
- `notify` hanya memberi tahu `stale` yang kode keluarnya bukan 0, sehingga slot terlewat tidak mengirim Telegram atau membuka Issue. Untuk sumber ritel yang ada (semua `stale_is_error_on_expected_day: true`) perilaku lain tidak berubah.
- Bila sumber masih menampilkan tanggal sasaran (tanggal data = sasaran), run terlambat tetap sukses seperti D-27; bila tanggal data < sasaran, tetap `stale` kode 3 seperti biasa.
**Konsekuensi:** tanggal yang terlewat tetap hilang (terlihat sebagai `stale` di `runs/` dan `status.json`), tetapi tidak lagi tercatat sebagai kegagalan sumber. Pemicu eksternal untuk ketepatan waktu (alternatif D-27) tetap satu-satunya cara mencegah kehilangan data.

### D-42 — Pegadaian di keempat slot dengan toleransi tanggal (mengubah D-25)

**Konteks:** sejak 26 Okt 2026 cron malam `scrape-retail` (19.05 dan 21.05 WIB) hampir selalu baru jalan antara 00.08 dan 05.12 WIB keesokan harinya. Data Pegadaian selamat hanya berkat D-27, dan karena snapshot hari D (terbit ±18.17–21.27 WIB) biasanya masih tampil sampai sore D+1. Pada 11 Nov snapshot 11 Nov terbit pukul 00.05 WIB, sehingga kedua run malam 10 Nov (02.34 dan 03.43 WIB) membaca 11 Nov dan seluruh 31 baris Pegadaian 10 Nov hilang (D-41). Run siang dulu ditolak (D-25) karena V-06 menuntut tanggal data = sasaran, padahal snapshot kemarin yang dibaca siang hari adalah data valid untuk tanggal kemarin.
**Keputusan:**
- `schedule_window: any` (baru): sumber ikut keempat cron `scrape-retail`. Pegadaian = `any`; jadwal cron tidak berubah. Run manual siang tidak lagi melewati Pegadaian.
- `accept_previous_day: true` (baru, default `false`): V-06 menerima tanggal data dalam rentang [sasaran − 1, max(sasaran, tanggal WIB saat run)]. Baris disimpan dengan tanggalnya sendiri (`tglBerlaku`), sehingga slot siang menambal snapshot kemarin bila slot malam gagal atau terlambat, dan run terlambat yang membaca snapshot hari berikutnya ikut menyimpannya. Upsert memperlakukan tanggal yang sudah ada sebagai unchanged atau revisi.
- Di luar rentang (mis. snapshot dua hari lalu) tetap `stale` dengan kode 3 dan memicu alarm di slot retry.
**Konsekuensi:** tiap tanggal punya hingga empat kesempatan selama snapshotnya tampil, bukan hanya dua slot malam. Paling banyak 4 run Pegadaian per hari (masing-masing 2 permintaan). Alarm "Pegadaian belum terbit hari ini" baru muncul keesokan harinya, karena slot malam yang membaca snapshot kemarin dianggap sukses. Tanggal tetap hilang bila snapshotnya hanya tampil singkat dan tidak ada run yang jatuh di jendela itu (kasus 10 Nov); penangkalnya tetap pemicu eksternal (D-27).

### D-43 — Beranda v2: harga dulu, perbandingan lintas merek, tema terang default

**Konteks:** 11 Nov 2026 beranda dibandingkan dengan harga-emas.co.id. Kartu harga pertama baru muncul sekitar 590 px dari atas: di atasnya ada judul 72 px, empat sel spot, dan lima chip status. Perbandingan antarmerek (pertanyaan utama pengunjung) hanya bisa dilakukan satu sumber per tab. Istilah nav (Explorer, Spread) asing bagi pengguna awam.
**Keputusan:**
- Acuan baru beranda: `plan/mockup/Main-v2.dc.html` (menggantikan `Main.dc.html` untuk `/`). Judul 46 px; empat kartu ringkas di hero (harga, perubahan, buyback, selisih + bar). Catatan sumber, PPh, dan Q-1 masuk panel ⓘ per kartu.
- Lima chip status digabung jadi satu tombol "Diperbarui …" yang bisa dibuka. Data spot dunia jadi satu baris ringkas di bawah kartu.
- Tabel "Semua gramasi" per sumber diganti matriks **Bandingkan per gramasi** (kolom: Antam LM, Antam Pegadaian, UBS, Galeri24; mode jual/buyback/selisih; per keping/per gram; penanda termurah/tertinggi/terkecil hanya bila ≥2 nilai tersedia). Ditambah grafik tren 1 g (7H/30H/90H/1T + tertinggi/terendah/rata-rata) dan bagian edukasi + FAQ.
- Label nav: Explorer → "Riwayat harga", Spread → "Selisih jual-beli". Rute tidak berubah.
- Tema default **terang**, latar terang dihangatkan (`--bg #F7F5F0`, token baru `--hero #EFECE4`). Pilihan tersimpan pengguna tetap dihormati.
**Konsekuensi:** dikerjakan dua gelombang: (1) hero, kartu, status, spot, nav, tema, edukasi/FAQ; (2) matriks dan grafik tren. Sampai gelombang 2 selesai, tabel lama tetap tampil. Tidak ada perubahan data atau build.

### D-44 — Retry cron tambahan dan alarm "data belum masuk"

**Konteks:** 11 Nov 2026 sampai 10.10 UTC belum ada satu pun run terjadwal `scrape-retail`/`scrape-macro`, padahal dua cron siang sudah lewat. (Koreksi 12 Nov: slot 10.25 WIB ternyata tetap berjalan pada 11.12 UTC, terlambat 7 jam 47 menit, bukan hilang; lihat D-45.) Beranda menampilkan harga 10 Nov sampai dipicu manual, dan tidak ada notifikasi karena `notify` hanya berjalan bila scrape berjalan. Chip "5 dari 5 sumber terkini" tetap hijau (ambang ≤ 2 hari).
**Keputusan:**
- `scrape-retail` mendapat retry tambahan: siang 12.25 & 15.25 WIB, malam 22.35 WIB. `scrape-macro` mendapat retry 18.40 WIB hari kerja. Retry tanpa kerja selesai ±20 detik karena `plan` melewati sumber yang sudah sukses.
- Retry makro melewati sumber yang sukses pada tanggal itu pukul ≥ 12.00 WIB (`succeededOn`): `xaus` selalu bertanggal hari bursa sebelumnya, jadi `doneToday` saja akan selalu mengulang. Sukses sebelum 12.00 WIB dianggap run kemarin yang terlambat.
- Workflow baru `watchdog.yml` (16.50 WIB: ritel jendela `day`; 23.20 WIB, diubah D-45 menjadi 23.50 WIB: semua sumber) membaca `status.json` dan mengirim Telegram bila sumber yang diharapkan hari itu belum masuk (ritel: `last_data_date` = hari itu; makro: `succeededOn`). Run merah bila Telegram tidak tersedia atau gagal, sehingga email GitHub menjadi cadangan.
**Konsekuensi:** watchdog sendiri juga cron GitHub dan bisa ikut terlambat, tapi dua jadwal terpisah memperkecil peluang semuanya terlewat. Jika masih sering terjadi, pemicu eksternal (`workflow_dispatch` lewat API) dipertimbangkan. `freshness.yml` (Fase 5, Issue) tetap direncanakan; watchdog hanya menutup kebutuhan alarm harian lebih awal. Pegadaian yang snapshot-nya baru terbit lewat 23.20 WIB bisa memicu alarm palsu.

### D-45 — Pemicu eksternal Cloudflare Workers (melengkapi D-44)

**Konteks:** riwayat 8–11 Nov 2026 menunjukkan tidak ada cron yang hilang, tetapi semua run terjadwal terlambat 4 jam 37 menit – 10 jam 24 menit (median 7 jam 37 menit). Primary siang 10.25 WIB selalu baru mulai 17.34–18.48 WIB, sehingga beranda menampilkan harga kemarin sampai sore. Retry D-44 ikut tergeser dan berdempetan dini hari; watchdog 23.20 WIB baru jalan 05.43 WIB.
**Keputusan:**
- Worker `apps/trigger` di Cloudflare Workers (paket Free, 4 dari 5 Cron Triggers per akun) memanggil `workflow_dispatch` tepat waktu dengan input `schedule` = cron GitHub yang ditiru: `scrape-retail` 10.25/13.25/19.05/21.05 WIB, `scrape-macro` 16.40/18.40 WIB hari kerja, `watchdog` 16.50/23.50 WIB.
- Workflow meneruskan input itu ke `--emulate`; `plan` dan `watchdog` memperlakukannya persis seperti run terjadwal cron tersebut (slot, jendela, tanggal sasaran). Hanya cron yang terdaftar di `SCHEDULES`/`WATCHDOG_SCHEDULES` yang diterima. RUN tetap mencatat `trigger: workflow_dispatch`, dan slotnya bukan `manual`, sehingga batas harian `retry-logammulia` tidak terpakai.
- Judul run dari Worker `scrape-retail (cron …)`; `retry-logammulia` juga bereaksi pada judul ini.
- Cron watchdog semua sumber digeser 23.20 → 23.50 WIB agar Worker cukup memakai satu cron (`50 9,16`).
- Hari-minggu cron Cloudflare memakai nama hari (`MON-FRI`), karena di Cloudflare `1` = Minggu; `1-5` sempat terpasang sebagai Minggu–Kamis saat deploy pertama 12 Nov.
- Cron GitHub tetap aktif sebagai cadangan. Bila Worker gagal dispatch, ia mengirim Telegram (opsional) dan cron GitHub tetap jalan walau terlambat.
**Konsekuensi:** perlu fine-grained PAT (hanya repo ini, Actions read/write) sebagai secret Worker, yang harus diperbarui saat kedaluwarsa. Cron GitHub cadangan yang datang ±7 jam kemudian: slot retry dilewati karena sudah sukses, tetapi slot primary menjalankan ulang sumbernya (commit data `+0` dan build Vercel tambahan, sekitar 2–3 kali sehari).

### D-46 — Cloudflare sebagai pemicu utama, cron GitHub hanya retry cadangan (melengkapi D-44, D-45)
**Konteks:** setelah D-45 ada 15 cron (GitHub 11, Cloudflare 4 yang memicu 8 run), dan cron GitHub yang tiba ±7 jam kemudian masih berslot `primary` sehingga menjalankan ulang sumber dan menghasilkan commit data `+0` serta build Vercel tambahan. Pemilik ingin cron lebih ramping dan harga pagi/siang di beranda sudah milik hari itu. Uji 12 Nov: Worker memicu `scrape-macro` 16.41 WIB dan `watchdog` 16.50 WIB tepat waktu; watchdog benar menandai ritel 12 Nov yang belum masuk karena slot pagi lewat sebelum Worker aktif.
**Keputusan:**
- *(Jadwal di butir ini digantikan D-67.)* Semua slot utama dipicu Cloudflare dengan **2 Cron Trigger**: `5 2,5,6,12,15,16 * * *` (09.05 primary siang, 12.05 retry siang, 13.05 watchdog siang, 19.05 primary malam, 22.05 retry malam, 23.05 watchdog semua sumber) dan `40 9 * * MON-FRI` (16.40 makro). Primary siang maju dari 10.25 ke 09.05 WIB karena Logam Mulia terbit ±07.30–08.40 WIB; bila UBS belum terbit, retry 12.05 menambal, dan watchdog 13.05 memberi alarm siang, bukan sore. *(Diubah D-63: UBS pindah ke jendela sore 15.05/17.05 WIB dengan watchdog 18.05 WIB.)*
- Kunci slot Cloudflare ada di `SCHEDULES`/`WATCHDOG_SCHEDULES` tetapi **tidak** di `on.schedule`, sehingga cron GitHub tidak pernah menjadi slot utama.
- Cron GitHub tinggal 5, semuanya cadangan: `scrape-retail` 04.15, 09.15 (retry `day`) dan 19.15 WIB (retry `evening`); `scrape-macro` 16.45 WIB hari kerja (retry); `watchdog` 23.15 WIB (semua sumber; tiba esok pagi, memeriksa tanggal cron-nya — penanda Worker mati total). Dicatat di `GITHUB_SCHEDULES`/`GITHUB_WATCHDOG_SCHEDULES`; tes memastikan YAML sama dan semuanya `retry`.
- Cron 04.15 WIB memanfaatkan keterlambatan GitHub agar tiba ±09–14 WIB. Pengaman `DAY_FROM` = 08.30 WIB: sumber jendela `day` dilewati bila run tiba sebelum jam itu pada tanggal sasarannya (juga run manual tanpa daftar sumber), alih-alih mencatat `stale`. Run kemarin yang tiba lewat tengah malam tidak terkena.
- Retry siang melewati sumber `accept_previous_day` (Pegadaian) yang hari ini sudah sukses: snapshot siang selalu milik kemarin, jadi ulangannya hanya commit `+0`. Retry malam tetap menjalankannya. *(Diubah D-66: snapshot pagi bisa carry-over; sumber carry-over tidak dilewati.)*
- Tidak ada cron dini hari di Cloudflare: belum ada sumber yang terbit sebelum ±07.30 WIB; snapshot Pegadaian yang sesekali terbit 00.05 WIB ditambal slot siang (D-42).
- `watchdog.yml` mendapat `run-name` `watchdog (cron …)` seperti dua workflow lain.
**Konsekuensi:** total cron 15 → 7. Retry malam terakhir maju 22.35 → 22.05 dan watchdog semua sumber 23.50 → 23.05 WIB; Pegadaian yang terbit setelah 22.05 bisa memicu alarm palsu sesekali. Slot 18.40 (retry makro) dan 15.25 (retry siang ketiga) tidak ada lagi di jalur tepat waktu; kegagalannya ditangkap watchdog dan cron cadangan. Keterlambatan cron GitHub dini hari belum terukur (data D-45 dari cron siang/malam); bila 04.15 sering tiba sebelum 08.30, cron itu tidak berguna dan bisa digeser. Perlu `wrangler deploy` ulang setelah perubahan ini. `plan/WORKFLOWS.md`, yang terhapus tak sengaja pada commit D-45, dipulihkan bersama perubahan ini.

### D-47 — Tata letak padat: isi utama tiap halaman alat terlihat tanpa scroll
**Konteks:** audit UI 12 Nov di 1366×768: header 139 px (chip status dan tombol tema turun ke baris kedua; 191 px di HP), pembuka halaman 231–257 px (judul 56 px). Akibatnya grafik utama mulai di y=539 (Explorer), 664 (Kelipatan), 677 (Bandingkan), bahkan 843 di Spread (di bawah lipatan); di HP panel "Series aktif" Explorer (±1.400 px) mendahului grafik.
**Keputusan:**
- Header satu baris di ≥ 1280 px (brand 30 px, judul 19 px, nav 36 px, tombol tema 36 px, padding 10 px → 57 px); di bawahnya dua baris (brand + status, lalu nav bergulir). Chip status di HP hanya tanggal ("Data" tetap untuk pembaca layar). Subjudul "Antam · UBS · Galeri24" hanya di ≥ 1536 px.
- `PageIntro` default `compact` (judul 36/28 px, lead 14 px, padding 24/20 px); ukuran mockup asli jadi `size="hero"` (404).
- `Segmented` dan `RangeControl` mendapat `size="sm"` (36 px desktop, 40 px di layar sempit) untuk toolbar padat di atas grafik.
- HP (< 640 px): lead dan eyebrow `PageIntro` disembunyikan (lead tetap di DOM); `Segmented scroll` dan pilihan rentang jadi satu baris geser; chip ringkasan Kelipatan bergeser horizontal; KPI Spread di bawah grafik; tinggi grafik lewat `useChartHeight(desktop, phone)`.
- Target per halaman alat di 1366×768: kartu grafik/hasil utama mulai ≤ ±330 px dan sebisa mungkin utuh di layar pertama; di HP grafik mendahului panel pengaturan.
**Konsekuensi:** menyimpang dari ukuran mockup `plan/mockup/*.dc.html` untuk header, pembuka halaman, dan toolbar; beranda tidak berubah. Target sentuh di layar sempit 40 px (masih di atas minimum WCAG 2.5.8 24 px, di bawah saran 44 px).

### D-48 — Skala teks bertingkat dan teks pendukung terlipat
**Konteks:** audit 13 Nov di HP: beranda memakai 9 ukuran berbeda antara 11–15 px (11, 11,5, 12, 12,5, 13, 13,5, 14, 14,5, 15) sehingga judul panel, isi, dan keterangan tampak sama besar; atribusi "Sumber: …" dan catatan kaki tampil penuh di setiap panel dan bersaing dengan angka.
**Keputusan:**
- Skala teks di `globals.css` (`@theme`): `2xs` 11 px (label kapital), `xs` 12 px (keterangan/meta), `sm` 14 px (teks pendukung, tabel, tombol), `base` 16 px (isi/lead), `lg` 18 px / `xl` 20 px (judul panel, angka sekunder), serif 26–60 px (judul seksi, angka utama). Ukuran arbitrer `text-[N px]` di bawah 16 px tidak dipakai lagi.
- Judul panel 20 px (18 px di HP); judul seksi serif 32 px (26 px di HP, di bawah judul halaman); lead beranda 14 px di HP.
- `SourceStamp` default terlipat di balik tombol "Sumber" (`InfoDisclosure`, `<details>` tanpa JS, dibuka dengan klik/ketuk). Beberapa sumber di satu panel digabung dalam satu lipatan (`bare`); catatan kaki tabel beranda ("Catatan") dan Bandingkan ("Sumber & catatan") ikut terlipat.
  - *13 Nov 2026:* lipatan `InfoDisclosure` diganti popover `InfoPopover` (tombol ⓘ, panel muncul di tempat ikon tanpa menggeser tata letak; tutup dengan klik di luar/Escape) di semua halaman, dan `InfoDisclosure` dihapus. Keterangan grafik Explorer juga pindah ke ⓘ di samping judul. Isi popover selalu dirender (disembunyikan dengan `hidden`), jadi tetap di DOM.
**Konsekuensi:** FR-26 tetap terpenuhi (atribusi ada di setiap tampilan harga, satu ketukan, dan tetap di DOM), tetapi tidak lagi terlihat tanpa interaksi. Disclaimer "bukan rekomendasi investasi" dan catatan indikatif spot tetap terlihat.

### D-49 — Halaman UBS diambil melewati cache FastCGI (melengkapi D-19)

**Konteks:** 13 Nov 2026 ketiga run UBS `stale`. Run 08.49 dan 09.06 WIB membaca data 12 Nov (UBS belum terbit, wajar). Run retry 12.05 WIB membaca grafik yang sudah memuat 13 Nov (Rp2.276.000), tetapi tabel halaman masih identik dengan snapshot 08.49 WIB (buyback 1 g Rp2.290.000 = harga 12 Nov), karena halaman disajikan dari cache FastCGI (`x-fastcgi-cache: HIT`). Uji 15.15 WIB: URL dengan query unik dijawab `x-fastcgi-cache: BYPASS`. Harga UBS juga bisa berubah lebih dari sekali sehari (grafik 13 Nov: 2.276.000 pukul 12.06, 2.269.000 pukul 15.15 WIB).
**Keputusan:** `fetchRaw` meminta `PAGE_URL?nc={epoch ms}` (`pageUrl()`). Endpoint grafik (POST admin-ajax) tidak di-cache dan tidak diubah. Parser dan `parser_version` tetap.
**Konsekuensi:** satu permintaan per run tetap menembus cache ke PHP situs (paling banyak beberapa kali sehari). Run yang jatuh tepat saat situs sedang memperbarui harga masih bisa `stale` dan ditambal slot berikutnya. Data UBS 12 Nov hanya tersedia sebagai buyback 1 g backfill (tidak ada run 12 Nov sebelum Worker aktif, D-46).

### D-50 — Token warna design system Momen Emas; tema gelap jadi Navy

**Konteks:** design system "Momen Emas" (13 Nov 2026, artifact claude.ai) menetapkan nama token yang sama dengan `globals.css`, tetapi mengganti tema gelap abu-arang (`#0e0f12`) dengan Navy (`#0f1a2b`), mengubah warna seri Antam dan Galeri 24 agar terbedakan bagi buta warna merah-hijau, dan menambah token `gold-strong`, `gold-glint`, `spot`, `navy`. Penerapan dibagi gelombang: (1) token, (2) nama, logo, favicon, OG, (3) warna seri grafik dan `spot`, (4) menu bawah dan tata letak HP.
**Keputusan (gelombang 1):**
- `:root` = tema terang (bawaan, D-43); `[data-theme='dark']` = nilai Navy dari design system. Tema terang tidak berubah kecuali `antam` `#a67c1e` dan `g24` `#9c3220`; Navy: `antam` `#e6c27a`, `g24` `#d8603c`.
- Token baru dan kelas Tailwind-nya: `gold-strong` (teks emas di atas `goldsoft`, dipakai menu aktif), `gold-glint` (penanda titik grafik), `spot` (seri pembanding non-brand), `navy` (warna merek tetap).
- `FALLBACK_TOKENS` grafik dan `themeColor` viewport mengikuti nilai baru (terang `#F7F5F0`, Navy `#0F1A2B`).
**Konsekuensi:** tampilan mode gelap berubah warna; tata letak, data, dan build tidak berubah. Seri non-brand (Kelipatan, premi, spread) masih memakai `gold`/`ubs`/`g24` sampai gelombang 3. Nama situs dan OG image (`#F4F4F1`) baru diubah di gelombang 2.

### D-51 — Nama "Momen Emas", logo Batang Berpanah, favicon dan OG navy

**Konteks:** gelombang 2 penerapan design system (D-50). Nama tampilan "Harga Emas Historis" (Q-5) deskriptif tetapi tidak berkarakter; design system menetapkan nama, tagline, logo, ikon, dan gambar pratinjau tautan.
**Keputusan:**
- Nama **Momen Emas**, tagline *Temukan momen terbaik membeli emas* (`SITE_NAME`, `SITE_TAGLINE` di `site-header.tsx`). `<title>` beranda "Momen Emas · Temukan momen terbaik membeli emas"; halaman lain "Explorer · Momen Emas" (pemisah `·`, sebelumnya `—`). Meta description mengikuti design system.
- Logo dirender inline oleh `BrandMark` (geometri `public/brand/momen-emas-mark-*.svg`) dengan token `--logo-bar-top/-base`, `--logo-arrow-start/-end`: flat di tema terang, gradasi di Navy; celah = `--bg`. Wordmark teks HTML: "Momen" serif + "Emas" serif italic `gold`. Header: logo 26 px (22 px di HP) + wordmark 20/18 px, sehingga tinggi header D-47 tetap.
- Favicon `app/icon.svg` = ikon flat navy; `app/apple-icon.png` dan ikon PWA 512 px; `app/manifest.ts` (`theme_color`/`background_color` `#F7F5F0`). OG image statis `app/opengraph-image.png` (1200×630, navy) menggantikan `opengraph-image.tsx`. Aset lockup di `public/brand/` untuk materi di luar situs.
- Beranda: tagline serif italic 22 px di bawah judul; "Bukan rekomendasi investasi." di akhir lead.
**Konsekuensi:** judul yang sudah terindeks mesin pencari berubah. Nama repo dan domain tetap. Ikon PWA 192 px belum ada (pakai SVG `any` + 512 px). Galeri24 tetap ditulis tanpa spasi seperti di seluruh situs (design system menulis "Galeri 24").

### D-52 — Warna brand hanya untuk brand; seri pembanding memakai `spot`

**Konteks:** gelombang 3 penerapan design system (D-50). Seri yang bukan brand memakai warna brand: Kelipatan (Rp/gram `gold`, US$/oz `ubs`, USD/IDR `g24`), premi Antam vs spot (`gold`), emas dunia dan kurs di Explorer (`gold`, `ubs`, `g24`), sehingga mudah tertukar dengan Antam, UBS, dan Galeri24. Spread Antam LM memakai `gold`, bukan `antam`.
**Keputusan:**
- `ColorToken` mendapat `spot` (netral: teks utama tiap tema). Seri pembanding: `spot` solid, lalu `spot` putus-putus, lalu `muted` solid. `gold` tidak dipakai sebagai warna seri.
- Kelipatan: Rp/gram `spot` solid, US$/oz `spot` putus-putus (1,8 px), USD/IDR `muted`; chip ringkasan menampilkan contoh garis (solid/putus-putus), bukan kotak warna.
- `MACRO_COLORS`: `xau_usd_oz` `spot`; kurs JISDOR, ECB, dan tahunan `muted`.
- Premi: premi harian `spot` (area), premi bulanan `spot` putus-putus. Spread Antam LM `antam`. Kalkulator tanpa brand jatuh ke `spot`.
- Penanda titik minimum (`highlightMin`) memakai `--gold-glint` dengan cincin `surface`; contoh garis putus-putus di legenda 5–4 seperti grafik.
**Konsekuensi:** tebal garis (2,2 / 1,8 px, pola 5–4) sudah sesuai dan tidak berubah. Kurs JISDOR dan ECB berwarna sama bila ditampilkan bersamaan di Explorer; dibedakan lewat legenda. Titik akhir (`endDot`) tetap berwarna seri agar tetap terhubung dengan legendanya. Batang sorotan di bar chart Spread tetap `gold` (aksen, bukan seri).

### D-53 — Menu bawah di HP; header HP satu baris

**Konteks:** gelombang 4 penerapan design system (D-50). Di HP header dua baris (brand + status, lalu nav pil bergulir, D-47) menghabiskan ruang di atas lipatan dan menyembunyikan sebagian menu di luar layar.
**Keputusan:**
- < 640 px (`sm`): `BottomNav` tetap di bawah, tinggi 64 px + `env(safe-area-inset-bottom)` (`viewportFit: 'cover'`). Empat tab berikon (Hari ini, Riwayat, Selisih, Bandingkan; label ringkas `NavItem.short`) dan tombol "Lainnya" yang membuka panel Kalkulator, Kelipatan, Data, dan tombol tema (`NavItem.more`). Tab aktif `goldsoft` + `gold-strong` 600 + `aria-current="page"`; "Lainnya" ikut aktif bila halamannya ada di dalamnya. Panel tertutup saat pindah halaman, Escape, atau ketuk di luar.
- Header HP satu baris: logo + wordmark dan chip tanggal data; nav pil dan tombol tema disembunyikan (55 px, sebelumnya ±105 px). `body` diberi `padding-bottom` setinggi menu.
- ≥ 640 px tidak berubah: nav pil di header (bergulir di tablet), tombol tema di header.
**Konsekuensi:** satu `nav` "Navigasi utama" yang terlihat di tiap ukuran (yang lain `display: none`). Label tab 11 px dengan `tracking-tight` agar "Bandingkan" muat di 360 px. Bagian Responsif design system yang lain (bottom sheet filter, navigator grafik disembunyikan, tinggi grafik 240/320/400) belum dikerjakan; tinggi grafik HP masih mengikuti `useChartHeight` D-47.

### D-54 — Sisa ketentuan Responsif design system: tinggi grafik, navigator, bottom sheet, tooltip

**Konteks:** gelombang 5 penerapan design system (D-50, D-53).
**Keputusan:**
- `useChartHeight(desktop, phone, tablet = min(desktop, 320))` kini tiga tingkat: < 640, 640–1023, ≥ 1024 px. Grafik utama Explorer 400 / 320 / 240 px (sebelumnya 380 / 300); Kelipatan HP 240 px. Bandingkan dan Spread tetap (sudah ≤ ukuran design system).
- Navigator rentang (slider ECharts) tidak dipasang bila grafik `compact` (< 520 px, praktis HP); rentang lewat chip 7H–Semua, zoom cubit/geser di dalam grafik tetap.
- Explorer di HP: panel "Pengaturan grafik" jadi lembar dari bawah (85dvh, z di atas menu bawah) yang dibuka tombol "Atur series (n)" di kartu grafik; ditutup "Selesai", ketuk latar, atau Escape. Tablet dan desktop tidak berubah.
- Tooltip grafik: latar `surface`, radius 12 px, contoh garis per seri (solid/putus-putus 5–4) menggantikan kotak warna.
- Beranda: pembanding spot dunia bertumpuk satu baris per angka di HP (label kiri, angka kanan), 2 per baris di tablet, satu baris di desktop. Kolom gramasi matriks menempel di kiri saat tabel digeser.
**Konsekuensi:** di tablet panel Explorer tetap di bawah grafik (design system: di atas grafik), karena panel ±1.400 px akan mendorong grafik ke bawah lipatan (bertentangan dengan D-47). Legenda di atas grafik desktop dan di bawah di HP belum diseragamkan; tiap halaman memakai posisi legenda yang sudah ada.

### D-55 — Panel pengaturan Explorer dirapikan; isi celah (forward-fill) aktif secara bawaan

**Konteks:** di panel "Pengaturan grafik" halaman Riwayat harga (Explorer), label series aktif memanjang 3–4 baris, tombol tambah sempit dan pudar saat nonaktif, jarak label dan kontrol tidak konsisten, di tablet panel memakan satu kolom penuh, dan di HP lembar bawah berisi kartu di dalam kartu. Celah yang tampil secara bawaan memutus garis grafik di banyak titik sehingga tren sulit dibaca.
**Keputusan:**
- Series aktif: judul ringkas (brand · gramasi) + label jenis harga (JUAL/BUYBACK), baris kedua sumber · satuan · sejak; tombol hapus bulat 40 px. Label panjang tetap dipakai di grafik, kartu, dan tabel.
- Tambah series: segmen produk dan kontrol tampilan memakai ukuran `sm`; pratinjau series yang akan ditambahkan (contoh garis + label); tombol "Tambah ke grafik" selebar panel dengan gaya utama; alasan nonaktif (sudah ada, maksimum, tanpa buyback) ditulis di bawah tombol, bukan menggantikan teks tombol.
- Tampilan: mode nilai satu baris empat segmen; kotak centang "Isi celah" dan "Pita min–maks" dalam satu grup berbingkai, isi celah di atas.
- Tablet (640–1023 px): panel dua kolom (Series aktif | Tambah series), Tampilan selebar penuh dengan dua kolom di dalamnya. Desktop: panel 320 px (sebelumnya 300). HP: bagian di lembar bawah tanpa kartu, dipisah garis, dengan pegangan lembar.
- **Isi celah aktif secara bawaan.** URL: tanpa parameter = aktif, `ffill=0` = mati (`decodeFlagOn`/`encodeFlagOn`); `ffill=1` lama tetap terbaca aktif. Titik terisi tetap ditandai "isi dari <tanggal>" di tooltip; catatan kaki grafik menjelaskan isi celah atau arsiran sesuai pilihan.
**Konsekuensi:** mengubah bawaan FR-35 dan P4-03 ("default tetap menampilkan celah"): celah kini hanya terlihat setelah isi celah dimatikan. Tautan lama tanpa `ffill` kini tampil terisi. Ringkasan rentang (hari tanpa data) tetap dihitung dari data asli.

### D-56 — Pilihan buyback hanya pasangan sah; pilihan tanpa pasangan diberi label

**Konteks:** di Spread, "Jual ke (harga buyback)" menampilkan semua sumber buyback, sehingga mudah memilih pasangan yang tidak sah (Antam dibeli di Pegadaian → UBS Lifestyle) dan baru diberi tahu setelahnya. Di Kalkulator, "Dijual ke" menampilkan opsi abu-abu "buyback tidak tersedia". Pilihan beli yang sama sekali tidak punya pasangan: Galeri24 (tidak ada data buyback) dan Pegadaian UBS 250/500 g (UBS Lifestyle tidak membeli kembali berat itu).
**Keputusan:**
- Daftar buyback hanya berisi pasangan sah: brand dan produk sama, dan ada buyback untuk berat itu (`buybackChoices`/`resolveBuyback` di `lib/spread.ts`, `sellChoices` di `lib/kalkulator.ts`). Tidak ada opsi nonaktif. Ganti tempat beli = buyback otomatis pindah ke pasangan sah pertama.
- Pilihan beli atau gramasi tanpa pasangan tetap bisa dipilih (harga belinya tetap berguna) tetapi diberi akhiran "· tanpa buyback" di dropdown. Bila dipilih, dropdown buyback dinonaktifkan dengan isi "Belum ada data buyback", dan penjelasannya ditampilkan: Spread menyarankan tempat beli lain atau pasangan populer; Kalkulator menawarkan tombol "Pakai <gramasi berpasangan terdekat>" (`nearestPairableWeight`), atau menjelaskan bahwa hanya harga beli yang tersedia bila brand itu tidak punya buyback sama sekali.
**Konsekuensi:** tautan lama dengan pasangan yang tidak sah tetap terbuka dengan pasangan sah terdekat. Bila kelak data buyback Galeri24 dikumpulkan, label dan keadaan nonaktif hilang dengan sendirinya karena dihitung dari katalog.

### D-57 — Favicon versi terang; footer ditata ulang

**Konteks:** favicon memakai ikon navy (D-51) yang terlihat gelap di tab peramban bertema terang. Footer berisi tiga kolom teks rapat: sumber data dan catatan berupa kalimat panjang yang dipisah titik tengah, tanpa tautan halaman, dan di tablet/HP kolomnya jatuh tidak beraturan.
**Keputusan:**
- `app/icon.svg` = mark light mode (batang `#A67C1E`/`#7A5A14`, celah dan latar `#F7F5F0`) dalam kotak membulat berbingkai tipis `#E1DFD8` agar tetap terlihat di tab terang maupun gelap. `apple-icon.png`, ikon PWA 512 px, dan OG image tetap navy.
- Footer berlatar `surface` dengan empat bagian: merek (logo + wordmark yang menaut ke beranda, tagline serif italic, deskripsi, tombol repositori GitHub), "Jelajahi" (tautan `NAV_ITEMS`, `nav` berlabel "Halaman"), "Sumber data" dalam dua kelompok berdaftar (harga emas Indonesia; pembanding dunia dan kurs), dan "Catatan" dalam kotak `surface2` per poin dengan "Bukan rekomendasi investasi." ditebalkan. Baris bawah terpisah garis: © tahun, lisensi, stempel build dan skema.
- Desktop (≥ 1024 px) empat kolom; tablet dan HP lebar (≥ 640 px) 2×2 dengan tautan Jelajahi dua kolom; HP bertumpuk, tautan Jelajahi dua kolom.
**Konsekuensi:** favicon berbeda dengan ikon PWA/Apple (navy). Footer sedikit lebih tinggi di HP karena tautan halaman ditambahkan.

### D-58 — Badge "termurah" turun baris di HP; titik status berdenyut; catatan kartu jadi popover

**Konteks:** di HP, harga dan badge "termurah" di matriks Bandingkan per gramasi dipaksa satu baris sehingga badge meluber ke kolom sebelah. Panel ⓘ di kartu harga hero membuka di dalam kartu dan menambah tingginya, sehingga kartu lain di baris yang sama tampak kosong.
**Keputusan:**
- Sel matriks `flex-wrap`: di kolom sempit badge turun ke bawah harga, tetap di dalam latar sorotan; di desktop tetap satu baris.
- Titik di tombol "Diperbarui …" diberi halo berdenyut (`motion-safe:animate-ping`) hanya bila semua sumber terkini; titik abu-abu tetap diam.
- Catatan ⓘ kartu harga menjadi popover melayang di bawah ikon (menutup saat klik di luar atau Escape); tinggi kartu tidak berubah.
**Konsekuensi:** baris matriks berisi badge sedikit lebih tinggi di HP. Pengguna dengan "kurangi gerakan" tidak melihat denyut.

### D-59 — Titik status berdenyut di semua mode, termasuk navbar

**Konteks:** denyut D-58 memakai `motion-safe:` sehingga hilang di perangkat yang meminta kurangi gerakan (mis. Windows dengan *Animation effects* mati), dan titik di chip navbar tidak berdenyut.
**Keputusan:** komponen `LiveDot` (`components/live-dot.tsx`) dipakai di chip navbar (`DataStatusChip`) dan tombol "Diperbarui" (`Freshness`). Halo `animate-ping` muncul bila data terkini, tanpa syarat `prefers-reduced-motion`; titik abu-abu tetap diam.
**Konsekuensi:** pengguna dengan pengaturan kurangi gerakan tetap melihat denyut kecil ini.

### D-60 — Buyback Logam Mulia per gram di semua halaman (memperluas D-39)

**Konteks:** aturan D-39 (satu harga buyback per gram Logam Mulia untuk semua ukuran keping) baru dipakai Kalkulator. Beranda, Bandingkan, grafik spread per gramasi, dan Explorer masih menampilkan buyback Antam LM hanya untuk 1 g, sehingga spread 0,5–1.000 g kosong. Pemilik proyek meminta aturan ini diterapkan menyeluruh (15 Nov 2026).
**Keputusan:**
- Aturan tunggal di `lib/data/catalog.ts`: `PER_GRAM_BUYBACK_FILES` (`logammulia-antam`), `hasPerGramBuyback`, `buybackFromGram` (buyback 1 g × berat, dibulatkan ke rupiah). Kalkulator memakai aturan yang sama (konstanta `BUYBACK_PER_GRAM` dihapus).
- Hari ini (`todayCells` → Beranda dan Bandingkan; `weightSpreads` → Spread): keping tanpa buyback memakai buyback 1 g **hanya bila tanggalnya sama** dengan harga jual keping itu (satu kali scrape). Sel ditandai `buybackDerived`.
- Explorer: opsi keping Logam Mulia tanpa buyback mendapat `buybackFromGram`, tanggal pertama buyback dari 1 g, dan series buyback = series 1 g × berat (label "buyback 1 g × berat").
- Data CSV tidak berubah: buyback selain 1 g tetap kosong di data, nilai turunan hanya dihitung di web. Sumber lain tetap ketat.
**Konsekuensi:** spread Antam LM per gramasi kini terlihat (mis. 14 Nov 2026: 0,5 g 12,4%, 1 g 8,9%, 1.000 g 6,7%). Catatan tabel di Beranda, Bandingkan, dan Spread menyebut aturan per gram. Bila Logam Mulia kelak mencatat buyback per keping, nilai sumber menang dengan sendirinya.

### D-61 — Kalkulator: harga beli bisa diubah dan berat lain untuk buyback per gram (memperluas FR-31)

**Konteks:** Kalkulator selalu memakai harga jual resmi sumber pada tanggal beli, jadi hanya menjawab "seandainya dulu beli di butik/aplikasi resmi". Banyak orang membeli emas batangan lewat reseller, marketplace, atau toko dengan harga yang sudah dinaikkan, lalu ingin tahu berapa yang kembali bila dijual ke tempat buyback resmi hari ini dan kapan balik modal. Untuk mereka, hasil dengan harga resmi terlalu optimis. Diusulkan pemilik proyek (15 Nov 2026), dengan syarat isian tambahan sesedikit mungkin dan tanpa istilah mode yang canggung.
**Keputusan:**
- **Tanpa mode atau toggle.** Ada satu isian baru, **"Total harga beli"** (Rp, pemisah ribuan saat mengetik, 1 s.d. 10¹²), yang otomatis terisi harga resmi × jumlah keping. Pengguna yang membeli dengan harga resmi tidak perlu menyentuhnya. Teks bantu: "Harga resmi <sumber>, <tanggal>. Ubah bila Anda membayar berbeda."
- **Setelah diubah:** isian ditandai "diubah" dengan tautan **"Kembalikan ke harga resmi"**. Nilai yang diketik tetap (tidak ikut berubah saat tanggal, sumber, berat, atau jumlah diganti), karena itulah yang dibayar. Harga per keping = total ÷ jumlah keping. Rumus `outcome`, `breakEven`, dan `chartModel` tidak berubah.
- **Selisih dari harga resmi** muncul otomatis di hasil bila nilainya diubah dan ada harga resmi pembanding untuk berat dan tanggal itu (aturan as-of 7 hari, DATA-MODEL §6.2): "x% di atas/di bawah harga resmi (Rp …)". Tanpa pembanding yang sah, kalimat ini disembunyikan; berat atau sumber lain tidak dipakai sebagai pengganti. Selisih > 50% atau < −20% memunculkan catatan "Periksa lagi nominalnya" tanpa memblokir.
- **Tanggal tanpa harga resmi** (sebelum data pertama atau di celah): isian kosong; pesan galat yang ada (`buyQuote` dengan saran "Pakai <tanggal>") mendapat alternatif "atau isi total harga beli". Tanggal tetap dibatasi ≤ data terbaru; catatan `truncated` berlaku bila buyback baru ada jauh setelahnya.
- **Berat lain:** dropdown gramasi tetap. Untuk sumber dengan `hasPerGramBuyback` (Logam Mulia, D-39/D-60) dan Tabungan Emas (`linear`), ada opsi terakhir **"Berat lain…"** yang membuka input angka 0,01–1.000 g (langkah 0,01). Nilai jual = buyback per gram × berat, dibulatkan ke rupiah. Bila berat itu tidak punya harga resmi, total harga beli wajib diisi. Sumber dengan buyback per keping tidak mendapat opsi ini.
- **"Beli di"** tidak diganti label: tetap menentukan brand/produk (pasangan D-56) dan pembanding harga resmi.
- **URL:** `p` = total harga beli (rupiah, tanpa pemisah), hanya ditulis bila diubah. `w` boleh desimal hanya bila sumber mendukung berat lain; selain itu `normalizeState` menggeser ke gramasi sah terdekat seperti sekarang. `p` tidak valid dibuang (kembali ke harga resmi).
- **Di luar cakupan**, disebut di teks bantu: perhiasan dan emas kadar < 24K, emas merek yang tidak dilacak, dan potongan atau biaya tempat buyback di luar harga terbitannya.
**Konsekuensi:** jalur bawaan tetap nol isian tambahan; kasus "harga digoreng" cukup satu isian. Tautan yang dibagikan setelah harga diubah memuat nominalnya di URL (disebut di teks bantu; tidak ada data yang dikirim ke server selain permintaan halaman statis). Tautan lama tanpa `p` tidak berubah. Implementasi di `apps/web/lib/kalkulator.ts` (logika murni + uji unit) dan `components/kalkulator-board.tsx`; tidak ada perubahan data atau build (P4-13).

### D-62 — Kesesuaian dengan design system: kontras hero, sorotan terbaik, ikon Apple, tabel bergulir

**Konteks:** audit 15 Nov 2026 web live terhadap design system Momen Emas (artifact claude.ai) menemukan: (1) teks `gold` di atas latar `hero` hanya 4,45:1 (tanggal, tagline, dan angka premi di strip spot beranda) sehingga gagal WCAG AA; (2) sorotan nilai terbaik di matriks beranda memakai `up` (hijau 10%), padahal hijau berarti harga naik; (3) `apple-icon.png` bersudut transparan sehingga iOS mengisinya hitam; (4) tiga wadah yang bisa digeser di HP (matriks beranda, tabel "Hari ini" Bandingkan, ringkasan Kelipatan) tidak bisa difokus keyboard; (5) ikon PWA 192 px belum ada (D-51).
**Keputusan:**
- Teks emas di blok `hero` memakai `gold-strong` (5,2:1 di tema terang; di Navy nilainya sama dengan `gold`).
- Sorotan nilai terbaik (termurah, tertinggi, terkecil) memakai `goldsoft`; contoh di legenda bertepi `goldline`, labelnya `gold-strong`. Selaras dengan "Termurah" berwarna `gold` di Bandingkan. `up`/`down` hanya untuk arah harga.
- `apple-icon.png` 180×180 persegi penuh navy tanpa sudut membulat (iOS membulatkan sendiri).
- Wadah yang bisa digeser diberi `tabIndex={0}`; matriks beranda dan tabel Bandingkan juga `role="region"` dengan `aria-label`.
- Manifest menambah ikon `/brand/momen-emas-app-icon-192.png`.
- Design system diperbarui mengikuti penyimpangan yang disengaja: favicon terang (D-57), logo header 26/22 px (D-51), panel Explorer di tablet di bawah grafik (D-54), isi celah bawaan dengan penanda wajib (D-55), penulisan "Galeri24", label menu, padding tablet 32 px, dan posisi legenda per halaman.
**Konsekuensi:** pemeriksaan axe (WCAG 2 A/AA) bersih di tujuh halaman, desktop dan HP, kedua tema. Tema Navy tidak berubah kecuali warna sorotan nilai terbaik.

### D-63 — UBS Lifestyle di jendela sore dan kalender Senin–Sabtu (melengkapi D-46, menutup Q-6 untuk UBS)

**Konteks:** sejak pemicu Cloudflare tepat waktu (D-46), UBS hanya dicoba 09.05 dan 12.05 WIB, dan hampir selalu `stale`. Run 13–16 Nov 2026: 09.06 WIB selalu membaca data kemarin; 12.06 WIB sudah terbit pada 13 Nov tetapi belum pada 16 Nov; sukses baru datang dari run manual 15.16 WIB (13 Nov) dan cron GitHub cadangan yang terlambat ke 16.32 WIB (16 Nov). Sebelum D-46 semua sukses UBS jatuh ±16–18 WIB karena cron GitHub terlambat. Jadi UBS terbit ±12.00–16.30 WIB (titik grafik hanya per hari, jam pastinya tidak tersedia). Selain itu kalender `business_days_id` (Senin–Jumat) membuat retry melewati UBS yang `stale` pada hari Sabtu, padahal UBS terbit hari Sabtu (31 Okt, 7 Nov, dan titik grafik 14 Nov). Akibatnya harga jual UBS 14 Nov tidak tercatat. Watchdog siang 13.05 WIB juga memberi alarm UBS yang memang belum waktunya terbit.
**Keputusan:**
- `schedule_window` baru `afternoon`: Cloudflare 15.05 WIB (`5 8 * * *`, primary) dan 17.05 WIB (`5 10 * * *`, retry). Cron GitHub cadangan 09.15 WIB (tiba ±14–19 WIB) kini mencakup jendela `day` dan `afternoon` (`SCHEDULES` memakai daftar `windows`). Sumber `afternoon` dilewati sebelum 12.00 WIB pada tanggal sasarannya (`AFTERNOON_FROM`). UBS pindah ke `afternoon`.
- `update_calendar` baru `mon_sat_id` = Senin–Sabtu dikurangi `holidays.yml`; dipakai UBS. Salinan `isExpectedDay` di web ikut diperbarui.
- Watchdog `afternoon` 18.05 WIB (`5 11 * * *`) memeriksa sumber ritel jendela `afternoon`; watchdog siang 13.05 WIB tidak lagi memeriksa UBS.
- Jam baru masuk ke Cron Trigger yang sudah ada (`5 2,5,6,8,10,11,12,15,16 * * *`), jadi tetap 2 dari 5 Cron Trigger paket Free. Worker harus di-deploy ulang.
**Konsekuensi:** UBS dicoba 15.05 dan 17.05 WIB plus cadangan GitHub; data UBS Sabtu kini diharapkan, sehingga stale Sabtu dicoba ulang, dialarmkan watchdog, dan tampil sebagai celah di grafik bila hilang. Minggu tetap bukan hari terbit. Harga 14 Nov hanya bisa ditambal buyback 1 g lewat `backfill.yml` (ubs-history); harga jual per gramasi hari itu hilang.


### D-64 — Galeri24 sebagai sumber buyback Antam/UBS/Galeri24 (menjawab Q-1, Q-7)

**Konteks:** Q-1/P5-06: Pegadaian tidak menampilkan buyback emas batangan. galeri24.co.id menampilkan harga jual + buyback per vendor dan gramasi lewat server route Nuxt `GET /api/gold-prices/page-data` tanpa token; `vendorCode` sama dengan `idVendor` Pegadaian. Probe dari runner GitHub (AS) lolos 17 Nov 2026 (P6-01). Server mengabaikan parameter `date`. Endpoint histori `GET /api/gold-prices` memuat ±178 ribu baris sejak 1 Feb 2024 (18 halaman `take=10000`); revisi intraday tetap berstatus 1.
**Keputusan:**
- Sumber baru `galeri24` (`galeri24@1.0.0`, `fetch_method: api`, jendela `afternoon`, kalender `daily`, `accept_previous_day`), fallback `__NUXT_DATA__` dari `/harga-emas` (devalue) hanya saat jalur utama gagal.
- Brand dan varian dari `vendorCode`, `status = 1`. Brand wajib antam/ubs/galeri24 (V-04 ≥ 5 gramasi, tanggal sama). **Baris opsional**: Lotus Archi (D-65) dan Antam non-Pegadaian (`00005201905007` → `antam`, `variant = non_pegadaian`, buyback untuk keping yang dibeli di luar Pegadaian) — tidak dihitung di V-04, tidak ikut cek tanggal; tanggal beda atau V-03 → baris dibuang + `note`. Vendor lain diabaikan.
- V-12 baru: `sellingPrice = ceil(price × (1 + margin/100) / 1000) × 1000`; pelanggaran → karantina `PRICE_FORMULA` lewat `ParseResult.suspect` (price/margin tidak masuk CSV).
- Web: hanya varian `` dan tahun produksi yang digabung (`isYearVariant`); varian lain selalu series terpisah.
- **Q-7 disetujui pemilik (17 Nov 2026):** histori dari `/api/gold-prices` boleh diambil sekali jalan (jeda ≥ 5 detik, hanya vendor target, per kunci `updatedAt` terbesar, `origin = backfill`, tanggal yang sudah di-scrape dibuang) — P6-11.
**Konsekuensi:** buyback harian Antam, UBS, Galeri24 tersedia; Q-1 terjawab dan P5-06 selesai. Harga jual Antam/UBS/Galeri24 tercatat dua kali (`pegadaian` + `galeri24`) sebagai seri terpisah. Run yang terlambat lewat tengah malam tidak bisa mengambil harga kemarin.

### D-65 — Brand Lotus Archi dari tiga kanal (mengubah D-30 untuk Pegadaian)

**Konteks:** Lotus Archi (`00005202001009`) ada di tabel Galeri24 (jual + buyback) dan Pegadaian (jual), serta di toko resminya lotusarchi.com (harga keping + buyback per gram, di belakang Cloudflare; probe dari runner lolos 17 Nov 2026). Harga berbeda per kanal. `robots.txt` lotusarchi.com: `User-agent: *` → `Allow: /` dengan `Content-Signal ai-train=no`; proyek mengambil satu halaman per hari untuk arsip harga, bukan pelatihan AI.
**Keputusan:**
- Brand baru `lotusarchi`. Di `galeri24` dan `pegadaian` (`pegadaian@1.2.0`) ia brand **opsional** (aturan baris opsional D-64). Ini mengubah kalimat D-30 "vendor tambahan tidak diambil" khusus Lotus Archi.
- Histori Pegadaian sejak 25 Okt 2026 dipulihkan dari `data/raw/pegadaian/` dengan job lokal `pegadaian-raw-brand` (P6-08; 138 baris, 23 tanggal).
- Sumber `lotusarchi`: **aktif sejak 17 Nov 2026 (`lotusarchi@1.0.0`, P6-09)**. Tabel HTML `/pricing/` ternyata salinan tersembunyi yang basi (1 gr 2.591.000 vs sebenarnya 2.397.000); harga sebenarnya diisi JavaScript dari `api.lotusarchi.com/harga-display` (harga keping, tanpa tanggal), dan tanggal + buyback per gram ada di `lotusarchi.com/wp-json/la/v1/harga-gold`. Karena itu scraper memakai **dua request JSON per run** — penyimpangan dari NFR-12 (satu request per run) yang disetujui pemilik 17 Nov 2026: tanpa keduanya tidak ada harga keping yang benar maupun tanggalnya. Tanpa stealth (D-24); `403`/tantangan → `BLOCKED`. Jadwal `afternoon`, `stale_is_error_on_expected_day: false` dan dikecualikan dari watchdog sampai jam terbit final dari observasi P6-01 (±21 Nov 2026).
**Konsekuensi:** hingga tiga seri Lotus Archi; spread Lotus Archi tersedia dari Galeri24. Buyback lotusarchi.com hanya disimpan di baris 1 g (pola D-26).

### D-66 — Harga carry-over Pegadaian/Galeri24 dan perbandingan "vs kemarin" (mengubah D-46, D-64)

**Konteks:** 18 Nov 2026 kartu Tabungan Emas, Galeri24, dan Lotus Archi menampilkan "Rp0 (0,00%) vs kemarin". Riwayat versi baris di git, snapshot `data/raw/`, dan API live menunjukkan Pegadaian dan Galeri24 menerbitkan harga hari D dalam beberapa versi. Malam D−1 (±17.50–21.00 WIB, kadang sampai 06.10 WIB) terbit baris berlabel D yang hanya **memperpanjang harga D−1**: Pegadaian menandainya `keterangan` "JUAL EB ddmmyy PER I". Harga baru D terbit ±10.05–10.50 WIB (`PER II`, kadang `PER III` sore hari, mis. 4 Nov). Hari tanpa perubahan (Minggu 15 Nov) hanya punya `PER I`. Run 09.05 WIB selalu mendapat versi carry-over, dan retry 12.05 WIB melewatinya (D-46: "snapshot siang selalu milik kemarin" — keliru). Galeri24: `page-data` tidak selalu mengembalikan versi terbaru. Pada 17 Nov pukul 15.06 WIB ia masih mengembalikan versi 10.03 WIB (= harga 16 Nov), padahal versi final 10.35 WIB (Antam 2.553.000) sudah ada di `/api/gold-prices`. Selain itu kartu selalu berlabel "vs kemarin", padahal `prev` bisa berjarak beberapa hari (UBS, Lotus Archi tanpa akhir pekan).
**Keputusan:**
- Baris **carry-over** = tanggal WIB `source_updated_at` < `date` (`isCarryOver`, `@gold/schema`). Sumber tanpa jam (UBS, Lotus Archi) tidak pernah carry-over.
- `status.json` mendapat `carry_over` per sumber harga: true bila semua baris bertanggal `last_data_date` pada run itu carry-over. `doneToday` dan pintasan retry D-46 tidak menganggap sumber carry-over sudah sukses, sehingga retry 12.05/22.05 WIB tetap menjalankannya.
- Galeri24 harian (`galeri24@1.1.0`) membaca `/api/gold-prices` halaman 1 dan mengambil versi status 1 dengan `updatedAt` terbesar per kunci untuk tanggal sasaran. `page-data` dan `__NUXT_DATA__` menjadi cadangan.
- Kartu Hari ini: baris carry-over menampilkan "Belum ada harga baru · berlaku sejak …", bukan perubahan 0%. Label "vs kemarin" hanya bila `prev` tepat sehari sebelumnya; selain itu "vs {hari, tanggal}". Kartu yang datanya lebih lama dari `as_of` diberi tanggal.
- Data Galeri24 17 Nov dikoreksi ke versi final.
**Konsekuensi:** hari tanpa harga baru (Minggu/libur) menjalankan ulang Pegadaian di setiap retry (commit `+0`). "vs kemarin" = harga final D − harga final D−1, sama dengan `percentageChangeHargaJual` di API Tabungan Emas Pegadaian (−0,68% pada 18 Nov).

### D-67 — Jadwal mengikuti jam terbit harga final, satu Cron Trigger (mengubah D-46, D-63)

**Konteks:** setelah D-66 jelas bahwa versi malam Pegadaian/Galeri24 hanya carry-over, jadi slot malam tidak menambah harga baru. Jam terbit harga final (data 26 Okt – 18 Nov 2026): Logam Mulia 08.20–08.51 WIB pada 18 dari 23 hari (sebelum 08.20 hanya 3 kali: 06.46, 07.58, 08.05; Minggu 8 Nov 10.27); Pegadaian PER II 10.05–10.50 WIB; Galeri24 10.15–11.01 WIB; UBS 12.00–16.30 WIB; JISDOR ±15.15 WIB. Revisi sore pernah terjadi (4 Nov: Pegadaian PER III 16.19, Galeri24 16.40, Logam Mulia 17.32). Jadwal lama (09.05/12.05/15.05/17.05/19.05/22.05 WIB) menampilkan Pegadaian/Galeri24 baru 12.05–15.05 WIB dan tidak pernah menangkap revisi sore. Pemilik ingin harga selalu terkini dengan cron sesedikit mungkin, termasuk slot pagi sebelum 09.00.
**Keputusan:**
- Satu Cron Trigger Cloudflare `20 1,2,4,6,9,10,12,16 * * *` (menit :20 dipakai bersama karena satu trigger = satu menit): 08.20 percobaan awal `day`; 09.20 retry `day`; 11.20 retry `day` + `midday`; 13.20 retry `day` + `midday` dan percobaan awal `afternoon`; 16.20 retry semua jendela + `scrape-macro` (Senin–Jumat, Worker memeriksa hari); 17.20 watchdog `day` + `midday`; 19.20 **sweep** primary semua jendela; 23.20 watchdog semua. Trigger kedua `40 9 * * MON-FRI` dicabut.
- Jendela baru `midday`: Pegadaian (dari `any`) dan Galeri24 (dari `afternoon`). UBS Lifestyle dan Lotus Archi tetap `afternoon`, Logam Mulia `day`.
- **Percobaan awal** (`early` per jendela di `SCHEDULES`): sumber dijalankan seperti retry, tetapi `stale` keluar dengan kode 0 tanpa alarm. Dipakai 08.20 (Logam Mulia belum terbit pada ±5 dari 6 hari) dan 13.20 untuk UBS/Lotus Archi.
- `DAY_FROM` 08.30 → 08.15 WIB agar slot 08.20 berjalan.
- Cron GitHub cadangan tinggal 4: `scrape-retail` 04.15 (jendela `day` + `midday`) dan 09.15 WIB (semua jendela siang), `scrape-macro` 16.45 WIB, `watchdog` 23.15 WIB. Cron 19.15 WIB dicabut.
**Konsekuensi:** run Cloudflare per hari 10 → 8 (9 di hari kerja). Harga Logam Mulia tampil 08.20 atau 09.20 WIB, Pegadaian/Galeri24 11.20 WIB (13.20 bila masih carry-over), UBS 13.20/16.20 WIB, revisi sore pada 19.20 WIB. Slot 08.20 sebagian besar menghasilkan run `stale` tanpa data. Worker `apps/trigger` harus di-deploy ulang (`wrangler deploy`) setelah kode ini ada di `main`; sampai itu, Worker lama mengirim kunci lama yang tidak lagi terdaftar dan diperlakukan sebagai `primary` tanpa saringan jendela.

### D-68 — Kalender final semua sumber ritel dan akhir observasi probe (menutup Q-6, melengkapi D-63, D-67)

**Konteks:** observasi Fase 1 (P1-11) dan probe terjadwal P6-01 (17–20 Nov 2026, 8 run) selesai. Logam Mulia dan Pegadaian terbit juga Sabtu–Minggu (mis. Logam Mulia Minggu 8 & 15 Nov; Pegadaian periode I Minggu). Galeri24 punya harga setiap hari termasuk 15, 16, 21 Nov. lotusarchi.com: ±11.45–12.00 WIB masih tanggal kemarin, 13.20 WIB sudah hari ini (18–20 Nov); `harga-gold` (521 tanggal sejak 27 Feb 2025) hanya punya satu hari Minggu, tidak pernah hari libur nasional, dan 11 dari 46 Sabtu 2026 kosong.
**Keputusan:**
- `update_calendar` final: `logammulia`, `pegadaian`, `galeri24` = `daily`; `ubslifestyle` = `mon_sat_id` (D-63); `lotusarchi` = `business_days_id`. Q-6 ditutup.
- `lotusarchi` tetap `afternoon` dan `stale_is_error_on_expected_day: true`. Sabtu tidak dijadikan hari yang diharapkan karena terbitnya tidak menentu; harga Sabtu tetap diambil bila ada.
- `schedule:` sementara di `probe.yml` dicabut; probe kembali hanya `workflow_dispatch`.
**Konsekuensi:** watchdog dan run 16.20 WIB kini membunyikan alarm bila lotusarchi.com tidak terbit di hari kerja. Grafik web mengikuti kalender baru lewat `meta.json` (`update_calendar` dari config), jadi Sabtu tanpa data Lotus Archi tidak ditandai celah.

### D-69 — Sumber `hrtagold` dan brand EMASKU (Hartadinata) (menjawab Q-8, Q-9, Q-11; Q-10 dijawab D-89)

**Konteks:** PT Hartadinata Abadi Tbk menerbitkan harga emas batangan EMASKU (0,1–1.000 g; seri Gold dan Prime) di hrtagold.id lewat satu endpoint JSON publik tanpa token (`GET /api/v1/brandings/price/daily`), dengan jual dan buyback per keping untuk semua gramasi. EMASKU tidak ada di Galeri24 maupun Pegadaian. `robots.txt` mengembalikan HTML SPA (tidak ada aturan sebenarnya). Probe runner GitHub 21 Nov 2026 11.05 WIB (run 44864330585) lolos. Hasil P7-02: tidak ada endpoint histori yang terlihat dari situs (Q-8); Syarat & Ketentuan menyatakan "Harga yang tercantum sudah termasuk pajak" (Q-9, beda dengan Logam Mulia, D-24); §9 Kekayaan Intelektual melarang menyalin, mempublikasikan, dan mendistribusikan Konten HRTA (termasuk database) tanpa izin, klausul paling ketat di antara sumber proyek (Q-11).
**Keputusan:**
- Sumber baru `hrtagold` (`hrtagold@1.0.0`, `fetch_method: api`), brand baru `emasku` — nama merek yang dikenal konsumen, sejajar dengan `antam`/`ubs` (bukan nama perusahaan `hartadinata`, yang juga menaungi merek lain seperti Ardore). Label tampilan: brand "EMASKU", sumber "Hartadinata" (subjudul kartu; 21 Nov 2026 atas permintaan pemilik, sebelumnya "EMASKU (Hartadinata)" yang berulang).
- Seri `Gold` → `variant = ''` (17 gramasi); seri `Prime` → `variant = 'prime'` (25/50/100 g), **seri terpisah, tidak pernah digabung** dengan Gold (hanya varian `` dan tahun produksi yang digabung, `isYearVariant`, D-64). Seri lain di respons dilewati + `note`.
- Satu `GET` per run (NFR-12), User-Agent proyek tanpa Origin/Referer/cookie. `403`/`429`/`503` atau tantangan → `BLOCKED`, tanpa penyamaran (D-24). Harga berupa number; buyback dibaca per keping untuk setiap gramasi, tidak pernah dihitung dari 1 g (buyback per gram turun pada ≥ 250 g). Respons tidak punya tanggal per baris: `source_updated_at` = `updated_date` (+07:00) untuk seluruh tabel, `data_date` = tanggal WIB-nya, sehingga baris tidak pernah carry-over (D-66).
- Validasi: V-04 ≥ 12 baris Gold (`MIN_ROWS`; Prime opsional dan tidak dihitung). Pelanggaran V-03 pada Gold menggagalkan run; pada Prime baris dibuang + catatan (aturan baris opsional D-64). Cek lunak: buyback Prime ≠ buyback Gold pada gramasi yang sama → catatan saja.
- **Q-8 ditutup:** tidak ada histori di situs; seri `emasku` mulai pada hari aktivasi (`active_from` 2026-11-21). Backfill hanya dibuat bila kelak ditemukan endpoint resmi (butuh persetujuan pemilik, pola Q-7). **Q-9 terjawab:** harga jual (kolom "Harga Dasar") sudah termasuk pajak menurut situs; disimpan apa adanya, web memberi catatan "sudah termasuk pajak (menurut situs)".
- **Q-11 diputuskan pemilik (21 Nov 2026):** `hrtagold` diaktifkan dan harganya ditampilkan serta dibagikan seperti sumber lain (arsip harga non-komersial, D-12, atribusi `hrtagold.id`, satu request per hari), dengan **risiko klausul §9 diterima**. Bila HRTA keberatan, sumber dinonaktifkan (`enabled: false`) dan data yang sudah ada ditinjau (dihapus atau disembunyikan dari web dan CSV terbuka).
- Aktivasi 21 Nov 2026: commit `39fc66b` (`enabled: true`, katalog `active_from` 2026-11-21); run pertama `scrape-retail` 44869032220 → `data: 2026-11-21 hrtagold✓ +20 ~0` (17 Gold + 3 Prime, 0 karantina). G7 mulai dihitung.
- Jadwal sementara (Q-10 **masih terbuka**, final di P7-08 setelah observasi probe sampai ±26–28 Nov 2026): `schedule_window: day`, `update_calendar: daily`, `accept_previous_day: true`, `stale_is_error_on_expected_day: false` (alarm stale mati sampai kalender terbukti, pola D-68). Temuan untuk P7-08: `updated_date` run pertama adalah 2026-11-21T11:39:52+07:00, sedangkan fetch lokal 08.30 dan probe runner 11.05 WIB melihat 08:12:26 dengan harga 0,1 g dan 0,25 g identik → situs mengubah cap `updated_date` di tengah hari (revisi atau simpan ulang). P7-08 harus menentukan slot mana yang dianggap "final".
- Web (P7-09–P7-13): kartu EMASKU di Hari ini dengan layout "4 + (EMASKU + Tabungan Emas)" (P7-10), token warna `emasku` (#B3237A / #F08BC4), tampil setelah data pertama; EMASKU juga di Spread, Bandingkan, Kalkulator (buyback per keping, bukan `hasPerGramBuyback`), Explorer (varian Prime), dan Data.
**Konsekuensi:** kartu batangan ke-5 di Hari ini, satu pasangan jual–buyback baru di Spread/Bandingkan, dua seri (Gold, Prime) di Explorer; buyback langsung per keping tanpa penurunan per gram. Seri mulai 21 Nov 2026 tanpa histori. Proyek kini memuat sumber dengan klausul hak cipta/database yang membatasi penyalinan; keputusan ini dapat dibalik kapan saja bila HRTA keberatan. Ketidakpastian jam terbit dan revisi intraday berarti baris `emasku` sehari bisa berubah beberapa kali sampai P7-08.

### D-70 — Bandingkan digabung ke Riwayat harga; premi Antam pindah ke Kelipatan (mengubah FR-30, FR-33, P4-05, P4-09, D-38, D-53)

**Konteks:** tinjauan user journey 21 Nov 2026. Grafik `/bandingkan` adalah Explorer dengan seri yang sudah dipilih (semua brand di satu gramasi, per gram), dengan kontrol rentang yang sama. Tabel "Hari ini" di halaman itu mengulang matriks "Bandingkan per gramasi" di beranda. Bagian premi Antam vs spot (D-38) tidak berhubungan dengan nama halamannya. Pemilik proyek pun bingung membedakan Bandingkan dan Riwayat harga, dan keduanya bersebelahan di menu bawah HP sementara Kalkulator ada di "Lainnya".
**Keputusan (pemilik, 21 Nov 2026):**
- Halaman Bandingkan dihapus dari navigasi dan sitemap. Riwayat harga (`/explorer`) mendapat preset **"Bandingkan semua brand"**: pilih gramasi, lalu seri diganti menjadi harga jual semua `COMPARE_DEFS` yang tersedia di gramasi itu (maks. 8 = `MAX_SERIES`) dengan mode nilai per gram; rentang dipertahankan.
- Tabel peringkat hari ini tidak dipindah; perannya diambil matriks beranda (sudah punya jual/buyback/spread dan per keping/per gram). Tautan "Semua gramasi & sumber →" di beranda menuju Riwayat harga dengan preset 1 g.
- Bagian premi Antam vs spot (`PremiumSection`, FR-33) pindah ke bawah grafik Kelipatan; keduanya menjawab "emas lokal vs emas dunia".
- `/bandingkan` tetap ada sebagai halaman pengalih (static export tidak mendukung redirect server): `?w=` dan `?r=` diteruskan, `m=idx` → mode indeks, lainnya → per gram. Tidak diindeks (`robots: noindex`).
- Menu bawah HP: Hari ini, Riwayat, Spread, **Kalkulator**; "Lainnya" berisi Kelipatan dan Data.
**Konsekuensi:** menu utama turun dari 7 ke 6 item. Konvensi garis putus-putus untuk harga di Pegadaian (khas Bandingkan) tidak dibawa; Explorer memakai warna dan gaya serinya sendiri. Tautan lama tetap berfungsi lewat pengalih. `lib/bandingkan.ts` tetap dipakai beranda, Kalkulator, dan preset.

### D-71 — Riwayat harga: satu baris kontrol (Gramasi · Tampilkan · Brand) dan pop-up Lanjutan (mengubah D-54, D-55, D-70)

**Konteks:** setelah D-70, Riwayat harga masih dibuka dengan panel kiri "Series aktif" + "Tambah series" (builder brand × sumber × gramasi × jenis harga, maks. 8). Pertanyaan yang paling sering ("harga brand mana yang lebih murah/berubah di berat X", "spread siapa yang melebar") butuh banyak klik, dan spread antarbrand hanya bisa dilihat satu pasangan per kali di halaman Spread. Mockup disetujui pemilik 21 Nov 2026: `plan/mockup/riwayat-kontrol-v3.{html,png}`.
**Keputusan:**
- **Mode dasar** (bawaan): satu baris kontrol di atas grafik: dropdown **Gramasi** (gramasi `compareWeights`), dropdown **Tampilkan** (`Harga jual` · `Buyback` · `Spread` · `Jual + spread`), dropdown **Brand** (daftar centang 8 `COMPARE_DEFS` + "Semua · Kosongkan"; tombolnya menampilkan titik warna brand aktif dan "n brand"), rentang cepat, dan tombol **⚙ Lanjutan**. Panel kiri dihapus; grafik selebar kartu.
- Brand tanpa data di gramasi itu, atau tanpa buyback (Antam/UBS di Pegadaian) saat Tampilkan ≠ Harga jual, tampil nonaktif dengan alasannya, tidak disembunyikan. Tabungan Emas selalu tersedia (linear, per gram).
- **Spread** = (jual − buyback) ÷ jual dari sumber yang sama per tanggal (`spreadPct`, lib/spread.ts); buyback Logam Mulia selain 1 g mengikuti aturan per gram D-60/D-39. Spread selalu dalam %, tidak terpengaruh mode nilai. **Jual + spread** = dua grafik bertumpuk dengan sumbu waktu dan zoom yang sama (harga di atas, spread % di bawah); tidak ada grafik dua sumbu Y.
- **Pop-up Lanjutan** (dialog di desktop, lembar bawah di HP): mode nilai (per keping/per gram/indeks/% ubah), agregasi, pita min–maks, isi celah, rentang kustom, dan **Seri manual** (builder lama). Perubahan langsung berlaku (tanpa tombol Terapkan); tombol "Selesai" menutup.
- **URL**: mode dasar `?g=1&v=sell|bb|spread|both&b=lm-antam,ubsl-ubs,…` (id `COMPARE_DEFS`; nilai bawaan tidak ditulis). Bawaan: 1 g, Harga jual, brand Antam LM, UBS Lifestyle, Galeri24, EMASKU. `?s=` (format lama) = **mode seri manual**: baris kontrol menampilkan "Seri manual (n)" + "Kembali ke pengaturan dasar", sehingga tautan lama tetap berfungsi. `m`, `agg`, `band`, `ffill`, `r` berlaku di kedua mode.
- Preset D-70 menjadi `?g={w}&b={semua brand yang ada di w}` (+`m=gram`); pengalih `/bandingkan` dan tautan beranda ikut format ini. Dropdown "Bandingkan semua brand" D-70 dihapus (perannya diambil "Semua" di dropdown Brand).
**Konsekuensi:** builder seri tetap ada tetapi tidak lagi jadi pintu masuk utama. Halaman Spread tetap untuk pasangan beli di A → jual di B dan spread per gramasi; spread antarbrand di tempat yang sama kini juga terlihat di Riwayat harga (tumpang tindih sebagian, ditinjau ulang bila membingungkan).

### D-72 — Riwayat harga: judul grafik dihapus, rentang pindah ke baris periode (melengkapi D-71)

**Konteks:** setelah D-71, judul besar grafik ("Harga jual 1 g dan spread · harian") hanya mengulang pilihan Gramasi dan Tampilkan tepat di atasnya. Di HP judul terlipat dua baris ("harian" sendirian) dan bersaing dengan judul halaman serif dan label grafik. Kata "harian" juga tidak menambah informasi pada agregasi bawaan.
**Keputusan (pemilik, 21 Nov 2026):**
- Judul besar grafik disembunyikan secara visual (`sr-only`, tetap jadi heading untuk pembaca layar). Label kecil di atas tiap grafik ("Harga jual per keping", "Spread (jual − buyback) ÷ jual", atau label mode di seri manual) selalu tampil.
- Baris kedua kartu = **periode · jumlah brand ⓘ** di kiri dan **rentang cepat** di kanan, karena teks periode adalah hasil tombol rentang. Di HP urutannya dibalik: rentang (dibagi rata selebar baris) di atas, teks periode kecil satu baris di bawahnya. Toolbar D-71 tinggal Gramasi · Tampilkan · Brand · Lanjutan.
- Agregasi hanya disebut bila bukan bawaan: "· penutupan mingguan/bulanan" di baris periode.
**Konsekuensi:** hierarki teks di kartu tinggal judul halaman → label grafik; tata letak sama di desktop, tablet, dan HP (hanya urutan di HP yang berbeda).

### D-73 — Riwayat harga: judul ringkas kembali, tanpa hitungan brand (mengubah D-72)

**Konteks:** tanpa judul, grafik terasa tak berlabel, dan tangkapan layar grafik yang dibagikan kehilangan konteks (pengaturan di toolbar tidak selalu ikut terpotret). Hitungan "· 4 brand" di baris periode justru mengulang tombol Brand. Di lebar tablet (±760 px) toolbar dan baris periode terlipat: label "Gramasi"/"Tampilkan" + tombol Lanjutan tidak muat satu baris.
**Keputusan (pemilik, 21 Nov 2026):**
- Kepala grafik = **judul ringkas** (18 px, satu baris: "Harga jual 1 g", "Spread 1 g", "Harga jual dan spread 1 g", "+ per gram/(indeks)/(% ubah)"; seri manual: label mode) dengan **periode** di bawahnya ("21 Okt – 21 Nov 2026", tahun ditulis sekali bila sama, ⓘ di sampingnya); rentang cepat di kanan, di HP selebar baris di bawah kepala.
- Hitungan brand/series tidak ditulis di kepala. Agregasi non-bawaan tetap "· penutupan mingguan/bulanan".
- Label kecil per grafik hanya pada **Jual + spread** (membedakan dua grafik); pada satu grafik judul sudah cukup.
- Label "Gramasi"/"Tampilkan" di toolbar hanya tampil ≥ 1024 px (`lg`), sehingga tablet tetap satu baris.
**Konsekuensi:** judul tetap sedikit mengulang toolbar, tetapi singkat dan menjadi konteks saat grafik dibagikan.

### D-74 — Riwayat harga: kartu statistik dan tabel "Ringkasan rentang" digabung jadi daftar "Dalam rentang ini"

**Konteks:** di bawah grafik ada kartu statistik per seri (harga akhir, % perubahan) **dan** tabel "Ringkasan rentang" (awal, akhir, %, terendah, tertinggi) untuk seri yang sama. Di HP keduanya jadi dua blok panjang dengan isi yang berulang. Mockup disetujui pemilik 21 Nov 2026: `plan/mockup/riwayat-ringkasan-v2.{html,png}`.
**Keputusan:**
- Satu daftar **"Dalam rentang ini"** menggantikan keduanya, sekaligus legenda grafik. Baris: warna garis (putus-putus = sesuai grafik), brand · sumber, **harga terakhir**; baris kedua **bilah rentang** (kiri = terendah, kanan = tertinggi dalam rentang, titik = harga terakhir, label ringkas "2,26 jt") dan % perubahan; catatan kecil hanya bila perlu ("data mulai 26 Okt", "terakhir 20 Nov" bila sumber belum terbit sampai akhir rentang). Mode spread/jual + spread menambah "spread x%" (merah bila ≥ 1,25× rata-rata rentangnya, agar selisih kecil tidak ikut diberi peringatan).
- Ketuk baris → detail: Awal, Terendah, Tertinggi + tanggal; di mode spread juga spread kini (Rp), rata-rata (n hari), tersempit + tanggal.
- **Penanda terbaik halus** (tanpa badge): garis emas 3 px di kiri, latar keemasan samar, harga berwarna emas, kata kecil di samping %. Arti "terbaik" mengikuti Tampilkan: Harga jual / Jual + spread = **termurah** (dibandingkan per gram, sehingga Tabungan Emas setara keping), Buyback = **tertinggi**, Spread = **tersempit**. Tidak ada penanda di seri manual atau mode indeks/% ubah (tidak sebanding).
- **Urutkan** (state lokal, tidak di URL): {terbaik} (bawaan) atau Perubahan; Jual + spread: Termurah atau Spread; seri manual: Bawaan atau Perubahan.
- Desktop/tablet memakai daftar yang sama dalam 2 kolom (≥ 1024 px), 1 kolom di bawahnya. Kartu statistik dan tabel lama dihapus. "ⓘ Sumber" di kaki daftar.
**Konsekuensi:** angka awal/terendah/tertinggi tidak lagi selalu tampil; tersedia lewat ketuk. Daftar menjadi satu-satunya legenda grafik (toolbar Brand tetap untuk memilih).

### D-75 — Perbaikan P1 evaluasi user journey 21 Nov 2026

**Konteks:** evaluasi ulang user journey (21 Nov 2026) menemukan lima masalah kecil yang langsung terasa: grafik menjebak scroll halaman, status "8 dari 8 sumber terkini" bertentangan dengan kartu "data 20 Nov", tautan "riwayat lengkap sejak 2010" membuka rentang 1 bulan, premi Antam (D-70) tertimbun di bawah tabel tahunan Kelipatan, dan tabel per gramasi beranda terpotong tanpa tanda bisa digeser.
**Keputusan:**
- Grafik: gulir vertikal biasa **diteruskan ke halaman** dan memunculkan petunjuk "Tekan Ctrl (⌘ di Mac) + gulir untuk memperbesar"; zoom = Ctrl/⌘ + gulir atau cubit trackpad (dikirim browser sebagai gulir + ctrlKey). Gulir horizontal, seret, dan cubit sentuh tetap seperti D-47/D-54.
- Chip pembaruan menghitung sumber yang datanya **hari ini** ("5 dari 8 sumber hari ini"), bukan "terkini" (≤ 2 hari). Titik di panel: hijau = hari ini, emas = 1–2 hari lalu, abu-abu = lebih lama. Titik berdenyut tetap memakai aturan ≤ 2 hari.
- Tautan beranda "Buka riwayat lengkap sejak 2010 →" membuka `/explorer?r=Semua`.
- Kelipatan: bagian premi Antam vs spot tampil tepat di bawah grafik, sebelum tabel "Angka di balik garis".
- Tabel per gramasi beranda: bayangan pudar di tepi kanan selama masih ada kolom tersembunyi (kolom gramasi sudah tetap).
**Konsekuensi:** di akhir pekan hitungan "hari ini" wajar kurang dari total (JISDOR dan sebagian sumber ritel tidak terbit); panel per sumber menjelaskannya.

### D-76 — Beranda: blok "Momen hari ini", kartu brand bisa diklik, petunjuk biaya bolak-balik (P2 evaluasi 21 Nov 2026)

**Konteks:** tagline situs "Temukan momen terbaik membeli emas", tetapi beranda hanya menyajikan angka; sinyal seperti spread Antam LM 16% (≈ 2× rata-rata 30 hari) tidak disorot. Kartu brand adalah jalan buntu (tidak bisa diklik). Tanda "termurah" di tabel per gramasi hanya menilai harga jual, padahal biaya bolak-balik (spread) yang menentukan untung-rugi.
**Keputusan:**
- **Blok "Momen hari ini"** di hero, di antara baris judul/status dan kartu: maksimal 3 kalimat deskriptif yang dihitung saat build dari `latest.json` (kartu Hari ini + `spark` 30 hari kalender), tanpa kata perintah (beli/jual/tunggu). Aturan, urut prioritas:
  1. **Spread melebar**: brand dengan spread hari ini ≥ 1,25× rata-rata spread 30 harinya (≥ 10 hari pasangan jual+buyback). "Spread Antam (Logam Mulia) 16,0%, 1,8× rata-rata 30 hari (8,9%)." Bila beberapa, yang rasionya terbesar disebut, sisanya "+n brand lain".
  2. **Posisi harga**: jumlah brand yang harga jualnya sama dengan terendah (atau tertinggi) 30 harinya. "Harga jual 5 dari 6 brand ada di titik terendah 30 hari." Dilewati bila nol.
  3. **Bolak-balik tersempit**: spread % terkecil di antara kartu ber-buyback; bila yang tersempit Tabungan Emas, keping fisik tersempit ikut disebut. "Selisih jual-beli tersempit: Tabungan Emas 3,19% · keping fisik: Galeri24 5,96%."
  - Tiap kalimat bertaut ke Riwayat harga dengan setelan yang relevan (mis. `?b=lm-antam&v=both`). Kaki blok: "Ringkasan otomatis dari data, bukan rekomendasi investasi." Bila tak ada kalimat yang lolos, blok tidak tampil.
- **Kartu brand bisa diklik** (pola *stretched link* agar tombol ⓘ tetap bisa ditekan): membuka Riwayat harga untuk brand itu dengan Tampilkan = Jual + spread (`?b={id}&v=both`). Peta kartu → id: `logammulia-antam`→`lm-antam`, `ubslifestyle-ubs`→`ubsl-ubs`, `galeri24-galeri24`→`g24-g24`, `galeri24-lotusarchi`→`g24-lotus`, `hrtagold-emasku`→`hr-emasku`, `pegadaian-pegadaian`→`tab`.
- **Tabel per gramasi**: pada mode Harga jual, legenda menambah petunjuk "Termurah dibeli belum tentu termurah bolak-balik — lihat tab Spread." dan penanda di tab Spread dinamai **"bolak-balik termurah"** (sebelumnya "terkecil").
**Konsekuensi:** blok bergantung pada spark 30 hari di `latest.json` (tanpa berkas tambahan). Kalimat bersifat deskriptif; disclaimer "bukan rekomendasi investasi" tetap berlaku.

### D-77 — Spread: perbaikan P1 evaluasi user journey 22 Nov 2026

**Konteks:** evaluasi user journey `/spread` (22 Nov 2026): spread Antam LM 16,03% (≈ 1,8× rata-rata 1 bulan 8,93%) tampil tanpa penanda; bagian bawah tidak mengikuti pasangan terpilih (grafik per gramasi bawaan UBS Lifestyle padahal catatannya merujuk "grafik di atas"; grafik spread % memakai rentang kartu atas tanpa keterangan); kartu "Pasangan lintas sumber" mengulang KPI; "Emas fisik vs tabungan emas" berisi 11 pasangan tanpa urutan dan tidak bisa diklik; pasangan dan rentang tidak tersimpan di URL (bertentangan dengan G-2).
**Keputusan:**
- **URL**: `?beli={id jual}&jual={id buyback}&r={rentang}` (nuqs, `history: replace`); bawaan `lm-antam`/`lm-antam`/`1B` tidak ditulis; id tak dikenal jatuh ke bawaan atau pasangan sah pertama. Kode rentang memakai `encodeRange`/`decodeRange` Explorer.
- **KPI "Spread hari ini"** menambah baris "n× rata-rata" (spread terakhir ÷ rata-rata rentang, `spreadSignal`); bila ≥ `SPREAD_WARN_RATIO` (1,25×, sama dengan D-74) nilainya merah dan diberi kata "melebar". Label KPI memakai kata ("Rata-rata 1 bulan"), bukan kode rentang (`rangeWords`).
- **Spread % per gramasi** otomatis berganti ke sumber buyback pasangan terpilih (`barIdForBuyback`; Tabungan Emas tidak punya padanan sehingga pilihan sebelumnya dipertahankan); pengguna tetap bisa memilih sumber lain. Catatan "dipakai grafik di atas" hanya tampil bila sumbernya memang sama.
- **Spread % dari waktu ke waktu** menulis periodenya di subjudul, agar jelas rentangnya mengikuti kartu atas.
- **"Bolak-balik hari ini"** menggantikan "Emas fisik vs tabungan emas" dan "Pasangan lintas sumber": satu daftar pasangan diurutkan dari spread tersempit (`sortByPct`), baris bisa diklik untuk memilih pasangan (menggulir ke kartu atas), pasangan aktif ditandai, baris pertama diberi kata "tersempit". Catatan pencocokan (brand/produk/gramasi/tanggal sama; buyback UBS tahun produksi berjalan) pindah ke ⓘ Sumber kartu atas.
**Konsekuensi:** tautan ke pasangan tertentu kini mungkin (beranda bisa memakainya nanti). Chip "Pasangan populer" dan daftar peringkat sebagian tumpang tindih; ditinjau bersama P2 (tata letak HP, gramasi selain 1 g) setelah mockup.

### D-78 — Harga jual UBS dari arsip raw untuk hari terbit tanpa titik grafik (melengkapi D-28, D-63)

**Konteks:** Sabtu 21 Nov 2026 semua run UBS `stale` (13.20, 16.20, 16.42 WIB: "tanggal data 2026-11-20 ≠ hari ini"), lalu sweep 19.20 WIB `BLOCKED` (HTTP 403, pertama kali untuk UBS). Parser memberi tanggal dari titik terakhir grafik buyback, dan grafik UBS tidak punya titik 21 Nov (per 22 Nov masih berakhir 20 Nov). Padahal tabel 16.20 WIB sudah memuat **harga jual baru** (1 g Rp2.267.800 → Rp2.278.500, 100 g Rp216.091.600 → Rp217.110.900), berbeda dari versi final 20 Nov 19.20 WIB, sementara buyback tetap Rp2.115.000. Pemeriksaan grafik histori (565 titik, 20 Nov 2023 – 20 Nov 2026): Sabtu tampil pada 35 dari 47 Sabtu 2026, termasuk 11 Sabtu terakhir; titik dengan buyback sama dengan titik sebelumnya tetap dicatat (mis. 28 Okt, 4 Nov), dan buyback Sabtu tidak pernah sama dengan Jumat (0 dari 31). Pindai ulang raw 26 Okt – 21 Nov: harga jual dan buyback UBS terbit terpisah (mis. 13 Nov 08.49 WIB harga jual baru, buyback dan grafik masih 12 Nov). Jadi 21 Nov adalah anomali di sisi UBS: harga jual terbit, buyback belum tercatat.
**Keputusan (pemilik, 22 Nov 2026):**
- Simpan **harga jual saja** untuk 21 Nov; buyback dibiarkan kosong (tidak disalin dari 20 Nov).
- Job lokal baru `ubs-raw-sell` (`ubs-raw-sell@1.0.0`, `localOnly`, `--input data/raw/ubslifestyle`, pola P6-08): parse ulang setiap raw run harian dengan parser `ubslifestyle`; snapshot dipakai bila (1) tanggal fetch WIB > tanggal grafik, (2) tanggal fetch adalah hari terbit `mon_sat_id`, (3) ada snapshot pembanding yang diambil pada tanggal grafik itu sendiri, dan (4) harga jualnya berbeda dari pembanding (snapshot terakhir hari itu). Baris: `date` = tanggal fetch, `sell_price` dari tabel, `buyback_price` null, `origin = backfill`. `select` membuang tanggal yang sudah punya harga jual UBS.
- Run 22 Nov 2026 (`local-20261121230406`): seluruh arsip hanya menghasilkan 21 Nov, 13 baris varian `2026`.
- Bila titik grafik 21 Nov kelak muncul, buyback 1 g diisi lewat `ubs-history` seperti biasa (varian `''`, D-28).
**Konsekuensi:** seri UBS 21 Nov punya harga jual tanpa buyback, jadi spread hari itu kosong. Scraper harian tidak diubah: tabel dengan harga jual baru tetapi grafik lama tetap `stale`; pola Sabtu ditinjau ulang bila berulang, dan job ini dijalankan lagi secara manual bila perlu. Karena harga jual bisa terbit lebih dulu atau terlambat dari buyback, harga jual UBS pada hari yang buyback-nya berubah tetapi harga jualnya sama dengan kemarin (mis. 10, 11, 16 Nov) mungkin carry-over; tidak dikoreksi.

### D-79 — Spread: grafik spread % masuk kartu pasangan (mockup `spread-grafik-v1`, mengubah D-77)

**Konteks:** panel "Spread % dari waktu ke waktu" selalu menampilkan Antam LM vs Tabungan Emas, tidak mengikuti dropdown pasangan (pemilik bingung, 22 Nov 2026), padahal spread dalam % adalah cara paling jelas melihat spread melebar. Mockup disetujui pemilik 22 Nov 2026: `plan/mockup/spread-grafik-v1.{html,png}`.
**Keputusan:**
- Kartu pasangan berjudul pasangan terpilih ("{beli} → {jual}", subjudul "per gram · periode") dan memuat **dua grafik bertumpuk** dengan rentang, celah, dan zoom bersama (pola "Jual + spread" D-71, `range`/`onRangeChange` + navigator): harga jual vs buyback (band) di atas, **spread % pasangan** di bawah dengan garis rata-rata rentang (putus-putus), titik tersempit, dan label nilai terakhir.
- **Pembanding Tabungan Emas**: garis hijau tipis di grafik spread, chip "Pembanding: Tabungan Emas" (bawaan aktif, state lokal, tidak di URL), disembunyikan bila pasangan terpilih Tabungan Emas; file Pegadaian hanya dimuat bila aktif.
- **KPI = legenda**: penanda putus-putus (rata-rata), titik emas (tersempit), titik merah (hari ini). Di HP KPI tampil di atas grafik (2×2: Spread hari ini, Titik impas, Rata-rata, Tersempit).
- Panel "Spread % dari waktu ke waktu" dihapus; "Spread % per gramasi" memakai lebar penuh.
- Chip "Pasangan populer": 5 pertama + "+n lainnya"; semua tampil bila pasangan aktif ada di luar 5 pertama.
**Konsekuensi:** tidak ada lagi grafik tetap Antam LM vs Tabungan Emas; perbandingan spread antarbrand dari waktu ke waktu ada di Riwayat harga (Tampilkan: Spread). Navigator zoom menambah tinggi kartu (grafik 250/200 px + 210/170 px).

### D-80 — Job penulis data checkout ujung cabang, bukan SHA pemicu (melengkapi WORKFLOWS §1)

**Konteks:** 30 Nov 2026 16.20 WIB Cloudflare memicu `scrape-macro` dan `scrape-retail` bersamaan. Grup `data-write` membuat `scrape-retail` menunggu sampai `scrape-macro` selesai dan mem-push `f0f5de0`, tetapi `actions/checkout` tanpa `ref` mengambil SHA saat run dipicu (`1500ecf`). `merge` menulis `data/meta/runs/2026.jsonl` dan `status.json` di atas basis lama, lalu `git pull --rebase` konflik di kedua file; tiga percobaan gagal (run 46389518463, Issue #14). Biasanya tidak terlihat karena pada 16.20 `scrape-retail` jarang punya pekerjaan (UBS dan Lotus Archi sudah masuk 13.20); hari itu UBS belum terbit.
**Keputusan:** job `plan` dan `merge` di `scrape-retail`/`scrape-macro`, serta `backfill` dan `decide` (quarantine), memakai `actions/checkout` dengan `ref: ${{ github.ref }}`, yaitu ujung cabang saat job mulai. Job `scrape` dan `notify` tidak diubah (tidak bergantung pada state data terbaru).
**Konsekuensi:** karena run penulis data berurutan, `merge` selalu mulai dari commit data terbaru dan `pull --rebase` hanya menjadi jaring pengaman untuk push di luar grup (mis. commit kode). Run hasil "Re-run" juga memakai ujung cabang, bukan kode saat run pertama.

### D-81 — Watchdog yang tiba esok hari memeriksa riwayat data, bukan hanya status terakhir (melengkapi D-27, D-44)

**Konteks:** cron cadangan `15 16 * * *` (23.15 WIB) kini tiba 05.40–15.15 WIB esok. Ia memeriksa tanggal cron-nya (D-27), tetapi `status.json` hanya menyimpan keadaan terakhir: begitu data hari baru masuk, `last_data_date` tidak lagi sama dengan tanggal itu dan sumber dilaporkan "belum masuk". Untuk data 7–12 Des 2026, enam run cadangan berturut-turut mengirim alarm palsu, padahal watchdog Cloudflare 23.20 WIB pada malam yang sama menyatakan semua sumber lengkap.
**Keputusan:** bila tanggal yang diperiksa sudah lewat (WIB) dan status tidak memenuhinya, watchdog mencari di riwayat: ritel = ada baris `data/prices/` bertanggal itu yang tidak semuanya carry-over (D-66); makro = ada run `success`/`partial` di `data/meta/runs/` yang selesai pada tanggal itu sejak 12.00 WIB. Watchdog pada hari yang sama tidak berubah.
**Konsekuensi:** run cadangan hanya berbunyi bila data tanggal itu memang tidak ada. Alarm carry-over di hari tanpa harga baru (mis. Galeri24 Minggu 6 Des) tetap ada.

### D-82 — Logam Mulia tidak lagi di-scrape otomatis; diisi lewat browser biasa (mengubah D-26, mencabut pemicu D-40)

**Konteks:** sejak 21 Des 2026 (antara 08.21 dan 19.26 WIB) seluruh run `logammulia` ditolak Akamai dengan HTTP 403: 14 run berturut-turut di Azure dan AWS, dengan image runner dan kode yang sama seperti run sukses terakhir. Mengganti channel Chromium (`e6f7a9c`) tidak berpengaruh, dan scraper publik lain dengan browser berbeda juga mulai mendapat 403 dari Actions pada 22 Des. Di browser biasa dari IP rumah halaman tetap terbuka, dengan struktur yang tidak berubah.
**Keputusan (pemilik, 22 Des 2026):**
- `manual: true` di `config/sources.yml`: `plan` tidak menjadwalkan sumber ini, tetapi watchdog tetap memberi alarm bila data hari itu belum masuk. Pemicu `workflow_run` di `retry-logammulia.yml` dicabut.
- Data harian dibaca dari halaman yang dibuka di browser biasa (tanpa stealth), sekali sehari, lalu dimasukkan dengan `scrape --source logammulia --raw <file> --raw-sha256 <hash>` dan `merge`. Parser dan validasi sama; hash dihitung di halaman agar salinan pasti utuh.
- Tidak memakai proxy, rotasi IP, atau penyamaran tambahan. Bila browser biasa juga ditolak, berhenti dan jangan mencoba ulang.
**Konsekuensi:** data Logam Mulia bergantung pada komputer pemilik. Hari yang terlewat hanya bisa ditambal untuk 1 g dari grafik (maks. 6 bulan). Solusi jangka panjang tetap akses resmi dari Antam (D-24).

### D-83 — Design system v2: bentuk punya satu arti, skala dipangkas dan dijaga tes (mengubah D-50, D-62)

**Konteks:** audit gaya terhitung di 7 halaman × 5 tampilan menemukan 33 nilai padding/margin, 20 gap, 14 radius, 5 gaya garis, dan 21 ukuran huruf. Kolom isian bergaris `--line` hanya 1,2–1,3:1 (WCAG 1.4.11 minta 3:1) dan tampak sama dengan kotak catatan; segmen terpilih tampak sama dengan tombol utama; ada lima gaya "terpilih".
**Keputusan (pilihan tipografi dan ikon oleh pemilik, 28 Des 2026):**
- **Satu arti per bentuk:** tepi `--edge` (≥ 3:1) = bisa ditekan atau diketik; isian `--surface2` tanpa garis = informasi; hitam = lakukan; emas = terpilih atau nilai terbaik. Tanpa garis aksen di sisi, gradasi hias, atau kotak putus-putus.
- **Skala tertutup:** spasi 2·4·8·12·16·24·32·48·64, radius 16/12/8/4/penuh, delapan ukuran huruf (12–48), tebal 400/600, satu bayangan. Skala bawaan Tailwind dimatikan di `globals.css`; `design-system.test.ts` gagal bila komponen memakai nilai lain.
- **Tipografi:** Instrument Serif hanya untuk judul di atas latar halaman, logo, tagline. Semua angka Inter.
- **Ikon:** hanya Lucide (16 px, navigasi 20 px, garis 1,75), kecuali logo dan merek GitHub. Kelipatan = panah naik, Lanjutan = penggeser.
- **Komponen bersama:** `Card`/`CardHead`/`SectionHead`, `Stat`, `Field`, `Chip`, `Switch`, `Modal`, `Button`, `ActionLink`. Kedua pop-up memakai `<dialog>` bawaan (fokus terkunci).
- **Dihapus:** meteran di kartu harga (batang terpanjang berarti spread tersempit), eyebrow yang mengulang nama tab, kotak "Estimasi, bukan valuasi" ganda, sparkline, orientasi vertikal BarChart, `tw-animate-css`, `--navy`.
- **HP:** kontrol Riwayat harga menjadi grid 2×2 berlabel; peristiwa yang berdekatan di grafik sempit dijarangkan. Chip header bertulis "Dicek …" agar tidak tertukar dengan "Diperbarui …" di beranda.
**Konsekuensi:** nilai baru harus masuk lewat token, bukan komponen. File `.dc.html` di `plan/mockup/` tidak diperbarui; bila berbeda, `globals.css` yang berlaku.

### D-84 — Kurs spot diisi saat merge; carry-over dinilai per produk (mengubah D-36, D-66)

**Konteks:** 28 Des 2026 beranda menampilkan kurs JISDOR 23 Des (Rp18.442) padahal 28 Des (Rp18.458) masuk pada run yang sama: `xaus` dan `jisdor` di-scrape paralel, dan kurs `spot.json` dibaca saat scrape. Selisih "satu hari kerja" (D-36) menjadi lima hari setelah libur Natal. Pada hari yang sama emas batangan Pegadaian masih `PER I` (terbit 27 Des), tetapi `carry_over` sumber bernilai false karena Tabungan Emas sudah terbit 10.09 WIB, sehingga retry dilewati dan watchdog diam, sedangkan Galeri24 dengan keadaan yang sama dialarmkan.
**Keputusan (pemilik, 28 Des 2026):**
- `merge` mengisi ulang `usd_idr`, `usd_idr_series`, dan `usd_idr_date` di `spot.json` setelah semua sumber di-upsert, dengan aturan D-36 (tanggal terbaru menang, JISDOR bila sama). Run kurs tanpa `xaus` memperbarui spot tersimpan. Kurs tidak pernah mundur, dan baris karantina tidak dipakai.
- `carry_over` di `status.json` dan pemeriksaan riwayat watchdog (D-81) bernilai true bila **salah satu produk** (`gold_bar`, `gold_savings`) semua barisnya carry-over (`hasCarryOverProduct`, `@gold/schema`). Kartu web tidak berubah karena sudah menilai per seri.
**Konsekuensi:** pada hari Minggu dan libur, watchdog juga mengalarmkan Pegadaian seperti Galeri24, dan retry menjalankannya lagi (commit `+0`). Status lama terkoreksi pada run berikutnya.

### D-85 — Halaman "Akses Ditolak" BI (HTTP 200) dihitung sebagai blokir (melengkapi D-36)

**Konteks:** sejak 29 Des 2026 firewall bi.go.id menolak runner GitHub dengan halaman "Akses Ditolak" ber-HTTP 200 (29 Des 16.21 WIB `westus`, 30 Des 00.33 WIB `eastus`, probe 30 Des 10.12 WIB `westus2`), padahal `westus2` dan `eastus` masih diterima antara 15 dan 25 Des. Dari IP rumah, User-Agent proyek yang sama tetap menerima halaman lengkap. Karena statusnya 200, run tercatat `PARSE_ERROR` dan fallback ECB (D-36) tidak berjalan.
**Keputusan (pemilik, 30 Des 2026):**
- Halaman penolakan dikenali dari teksnya dan diperlakukan sebagai `BLOCKED`, sehingga fallback Frankfurter → `usd_idr_ecb` berjalan. Support ID dicatat di `error_message` untuk ditanyakan ke BI.
- Halaman tanpa tabel yang bukan penolakan tetap `PARSE_ERROR` (perubahan layout).
- Tidak memakai proxy, rotasi IP, atau penyamaran (sama dengan D-82).
**Konsekuensi:** selama BI menolak, run `jisdor` berstatus `success` dengan catatan fallback, jadi alarm tidak berbunyi dan seri JISDOR tertinggal. Halaman BI memuat 10 hari kerja, jadi celah terisi sendiri bila akses pulih sebelum itu.

### D-86 — JISDOR diambil dari VPS Jakarta milik pemilik (melengkapi D-36, D-85)

**Konteks:** bi.go.id menolak runner GitHub sejak 29 Des 2026 (D-85). Satu request dari VPS Jakarta milik pemilik dengan User-Agent proyek diterima (30 Des 2026).
**Keputusan (pemilik, 30 Des 2026):**
- Cron di VPS menjalankan `ops/vps-jisdor/run.sh` pada hari kerja 15.45 WIB, dan 16.50 WIB bila kurs hari itu belum ada. Hanya untuk `jisdor`, satu halaman per run, User-Agent tetap jujur.
- Data dikerjakan di worktree sementara dari `origin/main`. Bila push kalah cepat dari workflow GitHub, merge diulang di atas ujung cabang terbaru (setara D-80), bukan rebase.
- Push memakai deploy key khusus repo ini. Bukan self-hosted runner, karena repo publik dan pull request orang lain bisa menjalankan kode di server.
- Tidak dipakai untuk Logam Mulia: situs itu menolak akses otomatis, bukan hanya jaringan tertentu (D-82). Bila VPS juga ditolak BI, tidak berpindah IP lagi.
- Setelah run pertama VPS berhasil (30 Des 2026 10.54 WIB), `jisdor` diberi `manual: true` di `config/sources.yml`: `scrape-macro` di GitHub tidak lagi memintanya, dan watchdog 23.20 WIB memberi alarm bila VPS tidak mengirim run sukses pada hari kerja.
**Konsekuensi:** kurs bergantung pada VPS; bila VPS mati tidak ada fallback ECB, tetapi halaman BI memuat 10 hari kerja sehingga celah terisi saat VPS pulih. Bila BI menolak VPS, fallback ECB berstatus `success`, jadi watchdog diam dan hanya Telegram dari VPS (opsional) yang mengabarkannya. VPS tidak membuka atau menutup Issue.

### D-87 — Logam Mulia: bookmarklet + satu perintah lokal (melengkapi D-82)

**Konteks:** pengisian harian D-82 terdiri dari beberapa langkah manual. Pemindahan ke VPS dan browser headless ringan dipertimbangkan dan ditolak: situs menolak akses otomatis, dan pindah jaringan sambil menyamar bertentangan dengan D-82 dan D-86.
**Keputusan (pemilik, 30 Des 2026):**
- Pemilik membuka halaman sendiri, lalu mengklik bookmarklet (`apps/scraper/scripts/logammulia-bookmarklet.js`). Bookmarklet hanya membaca yang tampil, membuka tab grafik "Harga Jual", dan menyalin `{sha256, body}` ke clipboard.
- Yang disalin hanya nama butik, tabel Emas Batangan, dan 10 titik terakhir grafik 1 g. Bagian lain halaman, termasuk nama akun, tidak ikut karena raw tersimpan di repo publik.
- `pnpm logammulia` menjalankan `scrape --raw`, `merge`, commit, dan push di worktree sementara dari `origin/main`; merge diulang bila push kalah cepat (pola D-86). Hanya hasil `success` bertanggal hari ini yang di-commit.
- Tanpa pengingat Telegram untuk saat ini; watchdog tetap memberi alarm bila data hari itu belum masuk.
**Konsekuensi:** tetap bergantung pada pemilik setiap hari. Bila situs mengubah tabel atau grafik, bookmarklet perlu diperbarui dan dipasang ulang.

### D-88 — Riwayat UBS Lifestyle disambung lintas tahun produksi (melengkapi D-08, D-28)

**Konteks:** 1 Jan 2027 UBS Lifestyle mengganti label tabelnya dari "Tahun 2026" menjadi "Tahun 2027". Web hanya membaca tahun produksi terbaru dan seri backfill `''`, sehingga riwayat harian 26 Okt–31 Des 2026 hilang dari Riwayat harga, tren beranda, Spread, dan Kalkulator, dan kartu UBS kehilangan pembanding kemarin. Datanya sendiri utuh di CSV.
**Keputusan (pemilik, 1 Jan 2027):**
- Tampilan menyambung semua tahun produksi menjadi satu seri, dari terbaru ke terlama, lalu `''`. Bila dua label ada pada tanggal yang sama, tahun terbaru menang (`yearVariants`, `@gold/schema`).
- Kartu beranda mengambil pembanding dan spark dari sambungan yang sama. CSV dan `series[]` di `latest.json` tetap terpisah per `variant`.
- Syarat "titik terendah/tertinggi 30 hari" tidak berubah: minimal 10 hari data (D-76), kini dinilai dari riwayat tersambung.
**Konsekuensi:** pergantian label Januari berikutnya tidak perlu tindakan. Bila kelak harga antar tahun produksi berbeda, pergantian label tampak sebagai lonjakan harga pada hari itu.

### D-89 — EMASKU pindah ke jendela sore, kalender Senin–Sabtu (menjawab Q-10, mengubah jadwal D-69)

**Konteks:** pada 14 dari 20 hari terbit terakhir (9–31 Des 2026), harga EMASKU hari itu baru masuk pada sapuan 19.20 WIB. Log probe menunjukkan harga sudah tayang jauh lebih awal, umumnya ±11.30–13.35 WIB. Penyebabnya dua: sumber dijadwalkan di jendela `day`, dan dengan `accept_previous_day: true` run 08.20 yang hanya mendapat harga kemarin tercatat `success`, sehingga semua slot `retry` hari itu dilewati (`caughtUp`). Contoh 1 Jan 2027: harga tayang 09.24 WIB, tetapi situs masih menampilkan 31 Des sampai sapuan malam. Dari 21 Nov 2026 sampai 1 Jan 2027 EMASKU tidak pernah terbit hari Minggu, tetapi terbit pada 24–26 Des dan 1 Jan.
**Keputusan (pemilik, 1 Jan 2027):**
- `schedule_window: afternoon`: percobaan awal 13.20, lalu 16.20, dan sapuan 19.20 WIB. Cron Cloudflare tidak berubah.
- `accept_previous_day: false`: harga kemarin menjadi `stale` (tanpa alarm), jadi slot berikutnya mencoba lagi. Memindah jendela saja tidak cukup.
- `update_calendar: mon_sat_id`: Minggu dan hari libur tidak diwajibkan. Harga hari libur tetap diambil bila terbit.
- `schedule:` sementara di `probe.yml` (P7-01) dicabut.
- `stale_is_error_on_expected_day` tetap `false`; mengaktifkan alarm diputuskan terpisah.
**Konsekuensi:** pada hari harga terbit pagi (±08.10–08.20 WIB), EMASKU tampil mulai 13.20, bukan 08.20. Slot 08.20 dan 09.20 WIB kini tanpa pekerjaan selama Logam Mulia diisi manual. Di hari libur, bila 13.20 masih harga lama, percobaan berikutnya baru 19.20.

### D-90 — Pembaruan dependensi pengembangan dan GitHub Actions ke Node 24

**Konteks:** audit 1 Jan 2027 menemukan 13 kerentanan (4 kritis, 3 tinggi), semuanya di alat tes dan lint, serta peringatan Node 20 dari action v4.
**Keputusan:**
- `vitest` 3 → 4.1.12 dan `typescript-eslint` → 8.79. `vite` ^7.3.8 dicantumkan eksplisit karena pnpm mengunci peer otomatis di versi lama yang rentan. Paket turunan lain dinaikkan lewat lockfile, tanpa `overrides`.
- `checkout` v7, `cache` v6, `setup-node` v7, `upload-artifact` v7, `download-artifact` v8, `pnpm/action-setup` v5. Dipilih v5, bukan v6, agar bootstrap pnpm 10 tidak berubah. Node proyek tetap 22 (`.nvmrc`).
**Konsekuensi:** `download-artifact` v8 menggagalkan langkah bila hash artifact tidak cocok (sebelumnya hanya peringatan).
