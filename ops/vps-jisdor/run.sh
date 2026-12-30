#!/usr/bin/env bash
# D-86 — JISDOR harian dari VPS Jakarta: scrape → merge → commit → push, khusus `jisdor`.
# Dipanggil cron (setup.sh). Data dikerjakan di worktree sementara dari origin/main, jadi clone ini
# tidak pernah berisi perubahan. Bila push kalah cepat, merge diulang di atas origin/main terbaru.
# Coba tanpa push: JISDOR_DRY_RUN=1 bash ops/vps-jisdor/run.sh
set -euo pipefail

REPO=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
ENV_FILE=${JISDOR_ENV_FILE:-$HOME/.config/jisdor-vps.env}
WORK=''

log() { echo "$(TZ=Asia/Jakarta date '+%F %T') $*"; }

# Kabar Telegram bila TELEGRAM_BOT_TOKEN dan TELEGRAM_CHAT_ID ada di ENV_FILE. Token lewat stdin
# agar tidak terlihat di daftar proses.
alert() {
  log "PERINGATAN: $*"
  if [[ -z ${TELEGRAM_BOT_TOKEN:-} || -z ${TELEGRAM_CHAT_ID:-} ]]; then return 0; fi
  printf 'url = "https://api.telegram.org/bot%s/sendMessage"\n' "$TELEGRAM_BOT_TOKEN" |
    curl -fsS -m 20 -o /dev/null -K - --data-urlencode "chat_id=$TELEGRAM_CHAT_ID" \
      --data-urlencode "text=JISDOR VPS: $*" || log 'Telegram gagal terkirim'
}

cleanup() {
  local code=$?
  if [[ -n $WORK ]]; then
    git -C "$REPO" worktree remove --force "$WORK/repo" >/dev/null 2>&1 || true
    rm -rf "$WORK"
    git -C "$REPO" worktree prune || true
  fi
  if ((code != 0)); then alert "run gagal (kode $code), lihat log di VPS"; fi
}

scraper() { (cd "$REPO" && pnpm --silent --filter scraper start "$@"); }

main() {
  if [[ -f $ENV_FILE ]]; then
    set -a
    # shellcheck source=/dev/null
    source "$ENV_FILE"
    set +a
  fi
  exec 9>"$REPO/.git/jisdor-vps.lock"
  flock -n 9 || { log 'run lain masih berjalan'; exit 0; }
  trap cleanup EXIT

  # Kode mengikuti main; hanya fast-forward, jadi clone yang diubah tangan akan gagal, bukan ditimpa.
  cd "$REPO"
  git pull --quiet --ff-only origin main
  pnpm install --silent --frozen-lockfile --filter scraper...

  local today
  today=$(TZ=Asia/Jakarta date +%F)
  if grep -q "^$today,usd_idr_jisdor,D," data/macro/usd_idr_jisdor.csv; then
    log "JISDOR $today sudah ada"
    return 0
  fi

  WORK=$(mktemp -d)
  mkdir -p "$WORK/out"
  git worktree add --quiet --detach "$WORK/repo" origin/main
  RUN_ID="local-vps-$(date -u +%Y%m%d%H%M%S)"
  export RUN_ID GITHUB_EVENT_NAME=schedule GITHUB_WORKFLOW=scrape-macro

  # Scrape sekali saja; hasil gagal tetap di-merge agar tercatat di runs/ dan status.json.
  local scrape_code=0
  scraper scrape --source jisdor --slot primary --date "$today" \
    --root "$WORK/repo" --out "$WORK/out/jisdor" || scrape_code=$?
  if [[ ! -f $WORK/out/jisdor/run.json ]]; then
    log 'scrape berhenti tanpa hasil'
    exit 1
  fi

  local attempt pushed=0
  for attempt in 1 2 3; do
    git fetch --quiet origin main
    git -C "$WORK/repo" reset --quiet --hard origin/main # hanya worktree sementara
    git -C "$WORK/repo" clean -fdq
    scraper merge --in "$WORK/out" --expected jisdor --date "$today" \
      --root "$WORK/repo" --summary "$WORK/summary.json"
    git -C "$WORK/repo" add data
    if git -C "$WORK/repo" diff --cached --quiet; then pushed=1; break; fi
    if [[ ${JISDOR_DRY_RUN:-} == 1 ]]; then
      git -C "$WORK/repo" diff --cached --stat
      git -C "$WORK/repo" diff --cached -- data/macro
      log 'uji coba: tidak di-commit'
      pushed=1
      break
    fi
    git -C "$WORK/repo" -c user.name=jisdor-vps -c user.email=jisdor-vps@localhost \
      commit --quiet -m "$(node -p 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).commit_message' "$WORK/summary.json") (vps)"
    if git -C "$WORK/repo" push --quiet origin HEAD:main; then pushed=1; break; fi
    log "push ke-$attempt ditolak, merge diulang"
    sleep $((attempt * ${JISDOR_RETRY_SECONDS:-20}))
  done
  if ((pushed == 0)); then log 'push gagal 3 kali'; exit 1; fi
  if ((scrape_code != 0)); then exit "$scrape_code"; fi

  # Fallback ECB berstatus success (D-36), jadi harus dikabarkan sendiri.
  if grep -q 'fallback Frankfurter' "$WORK/out/jisdor/run.json"; then
    alert 'BI tidak bisa diakses dari VPS, kurs ECB dipakai sebagai cadangan'
  fi
  log 'selesai'
}

# Seluruh skrip dibaca dulu sebelum jalan, karena `git pull` bisa mengganti file ini.
main "$@"
exit
