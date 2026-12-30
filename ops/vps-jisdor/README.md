# vps-jisdor — JISDOR dari VPS Jakarta (D-86)

bi.go.id menolak runner GitHub sejak 29 Des 2026 (D-85), tetapi menerima VPS Jakarta. Cron di VPS
menjalankan `run.sh` pada hari kerja **15.45 WIB** dan **16.50 WIB** (dilewati bila kurs hari itu
sudah ada): scrape → merge → commit → push, hanya untuk `jisdor`.

## Pasang (sekali, di VPS)

Butuh `git`, `flock`, `curl`, `cron`, Node ≥ 22, dan pnpm (`corepack enable`).

1. **Deploy key.** Buat kunci khusus, lalu tempel isi `.pub` di GitHub → repo → Settings →
   Deploy keys → Add deploy key, centang **Allow write access**. Kunci ini hanya berlaku untuk repo ini.

   ```bash
   ssh-keygen -t ed25519 -N '' -C jisdor-vps -f ~/.ssh/jisdor_deploy
   cat ~/.ssh/jisdor_deploy.pub
   ```

2. **Clone** khusus untuk cron. Jangan dipakai untuk mengedit: `run.sh` berhenti bila `main` lokal
   tidak bisa di-fast-forward. Saat ditanya, cocokkan sidik jari host dengan yang diterbitkan GitHub.

   ```bash
   GIT_SSH_COMMAND='ssh -i ~/.ssh/jisdor_deploy -o IdentitiesOnly=yes' \
     git clone git@github.com:hafidznrg/gold-price-tracker.git ~/gold-price-tracker
   cd ~/gold-price-tracker
   git config core.sshCommand 'ssh -i ~/.ssh/jisdor_deploy -o IdentitiesOnly=yes'
   ```

3. **Telegram (opsional)**, kabar bila run gagal atau kurs cadangan dipakai:

   ```bash
   mkdir -p ~/.config && install -m 600 /dev/null ~/.config/jisdor-vps.env
   nano ~/.config/jisdor-vps.env   # TELEGRAM_BOT_TOKEN=…  dan  TELEGRAM_CHAT_ID=…
   ```

4. **Uji tanpa push**, lalu jalankan sungguhan sekali, lalu pasang cron:

   ```bash
   JISDOR_DRY_RUN=1 bash ops/vps-jisdor/run.sh
   bash ops/vps-jisdor/run.sh
   bash ops/vps-jisdor/setup.sh
   ```

## Operasional

- Log: `~/jisdor-vps.log`. Jadwal: `crontab -l`. Ulangi `setup.sh` bila versi Node berpindah folder.
- Kode mengikuti `main` otomatis di setiap run, jadi siapa pun yang bisa push ke `main` bisa
  menjalankan kode di VPS ini.
- Bila VPS juga ditolak BI, kurs ECB dipakai sebagai cadangan dan Telegram mengabarkannya. Jangan
  mencari IP lain; tanyakan ke BI dengan Support ID di `error_message` (D-85).
- Copot: hapus baris bertanda `jisdor-vps` lewat `crontab -e`, lalu hapus deploy key di GitHub.
