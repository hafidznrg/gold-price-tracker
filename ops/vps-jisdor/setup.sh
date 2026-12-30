#!/usr/bin/env bash
# D-86 — pasang/perbarui cron JISDOR di VPS. Aman dijalankan ulang: baris cron lama diganti.
set -euo pipefail

REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
RUN="$REPO/ops/vps-jisdor/run.sh"
LOG="$HOME/jisdor-vps.log"
MARK='# jisdor-vps (D-86)'
SLOTS=(15:45 16:50) # WIB; JISDOR terbit ±15.15, slot kedua dilewati bila yang pertama berhasil

for bin in git node pnpm flock curl crontab; do
  command -v "$bin" >/dev/null || { echo "Belum terpasang: $bin" >&2; exit 1; }
done
if (($(node -p 'process.versions.node.split(".")[0]') < 22)); then
  echo "Butuh Node 22 atau lebih baru, terpasang $(node -v)" >&2
  exit 1
fi
(cd "$REPO" && pnpm install --frozen-lockfile --filter scraper...)

# Cron memakai zona waktu server, jadi jam WIB diterjemahkan lebih dulu.
lines=''
for slot in "${SLOTS[@]}"; do
  at="TZ=\"Asia/Jakarta\" 2026-01-05 $slot" # Senin
  if [[ $(date -d "$at" +%u) != 1 ]]; then
    echo "Zona waktu server menggeser hari untuk $slot WIB; atur cron secara manual" >&2
    exit 1
  fi
  lines+="$(date -d "$at" '+%-M %-H') * * 1-5 PATH=$(dirname "$(command -v node)"):$(dirname "$(command -v pnpm)"):/usr/bin:/bin bash \"$RUN\" >>\"$LOG\" 2>&1 $MARK"$'\n'
done
current=$(crontab -l 2>/dev/null | grep -vF "$MARK" || true)
printf '%s' "${current:+$current$'\n'}$lines" | crontab -
echo "Cron terpasang (zona waktu server: $(date +%Z)):"
crontab -l | grep -F "$MARK"
