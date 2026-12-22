#!/usr/bin/env bash
set -euo pipefail

# 14-day Testnet Soak-Test Monitor & Daily Markdown Report Generator.
# Records REAL live metrics to JSONL (zero fabricated values).
# Run via cron/systemd timer every 5 minutes, or pass --once for a single sample.

RPC_URL="${RPC_URL:-http://127.0.0.1:26657}"
REST_URL="${REST_URL:-http://127.0.0.1:1317}"
INDEXER_URL="${INDEXER_URL:-}"
FAUCET_URL="${FAUCET_URL:-}"
OUT_DIR="${OUT_DIR:-.localnet/soak}"
MODE="${1:---once}"

mkdir -p "${OUT_DIR}"

sample() {
  local ts day log_file report_file
  ts="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  day="$(date -u +%Y-%m-%d)"
  log_file="${OUT_DIR}/metrics-${day}.jsonl"
  report_file="${OUT_DIR}/daily-report-${day}.md"

  local t0 t1 rpc_ms height catching peers inflation supply indexer_lag faucet_ok disk_pct mem_info
  t0="$(python3 -c 'import time; print(int(time.time()*1000))')"
  if STATUS="$(curl -sf --max-time 5 "${RPC_URL}/status" 2>/dev/null)"; then
    t1="$(python3 -c 'import time; print(int(time.time()*1000))')"
    rpc_ms=$((t1 - t0))
    height="$(echo "${STATUS}" | jq -r '.result.sync_info.latest_block_height')"
    catching="$(echo "${STATUS}" | jq -r '.result.sync_info.catching_up')"
    peers="$(curl -sf --max-time 3 "${RPC_URL}/net_info" 2>/dev/null | jq -r '.result.n_peers' || echo "null")"
  else
    rpc_ms="null"; height="null"; catching="null"; peers="null"
  fi

  inflation="$(curl -sf --max-time 4 "${REST_URL}/cosmos/mint/v1beta1/inflation" 2>/dev/null | jq -r '.inflation' || echo "unavailable")"
  supply="$(curl -sf --max-time 4 "${REST_URL}/cosmos/bank/v1beta1/supply" 2>/dev/null | jq -r '.supply[] | select(.denom=="uxpl") | .amount' || echo "unavailable")"

  if [[ -n "${INDEXER_URL}" ]]; then
    indexer_lag="$(curl -sf --max-time 4 "${INDEXER_URL}/api/v1/reconcile" 2>/dev/null | jq -r '.sync_lag' || echo "null")"
  else
    indexer_lag="null"
  fi
  if [[ -n "${FAUCET_URL}" ]] && curl -sf --max-time 3 "${FAUCET_URL}/health" >/dev/null 2>&1; then
    faucet_ok="true"
  else
    faucet_ok="false"
  fi
  disk_pct="$(df -P / | awk 'NR==2 {print $5}')"
  mem_info="$(uname -s)"

  printf '{"ts":"%s","rpc_ms":%s,"height":%s,"catching_up":%s,"peers":%s,"inflation":"%s","supply_uxpl":"%s","indexer_lag":%s,"faucet_up":%s,"disk_used":"%s","os":"%s"}\n' \
    "${ts}" "${rpc_ms}" "${height}" "${catching}" "${peers}" "${inflation}" "${supply}" "${indexer_lag}" "${faucet_ok}" "${disk_pct}" "${mem_info}" >> "${log_file}"

  local samples
  samples="$(wc -l < "${log_file}" | tr -d ' ')"
  cat > "${report_file}" <<EOF
# XPL Network Daily Soak Report — ${day}

- **Samples recorded:** ${samples}
- **Latest sample (UTC):** ${ts}
- **Latest block height:** ${height}
- **RPC latency:** ${rpc_ms} ms
- **Catching up:** ${catching}
- **Peers:** ${peers}
- **Supply (uxpl):** ${supply}
- **Inflation:** ${inflation}
- **Indexer lag:** ${indexer_lag}
- **Faucet healthy:** ${faucet_ok}
- **Root disk used:** ${disk_pct}
- **Raw log:** \`${log_file}\`

> All values captured live from running endpoints (zero simulated metrics).
EOF
  echo "Recorded soak sample -> ${log_file} & ${report_file}"
}

if [[ "${MODE}" == "--once" ]]; then
  sample
else
  while true; do
    sample
    sleep 300
  done
fi
