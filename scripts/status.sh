#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BASE_DIR="${ROOT_DIR}/.localnet"
RPC_PORTS=(26657 26667 26677)

if [[ ! -d "${BASE_DIR}" ]]; then
  echo "Localnet not initialized."
  exit 1
fi

MODE="$(cat "${BASE_DIR}/mode" 2>/dev/null || echo single)"
if [[ "${MODE}" == "multi" ]]; then
  NODE_COUNT=3
else
  NODE_COUNT=1
fi

echo "==> XPL Network Localnet Status (mode=${MODE})"
for ((i=0; i<NODE_COUNT; i++)); do
  PORT="${RPC_PORTS[$i]}"
  if STATUS="$(curl -sf "http://127.0.0.1:${PORT}/status" 2>/dev/null)"; then
    MONIKER="$(echo "${STATUS}" | jq -r '.result.node_info.moniker')"
    HEIGHT="$(echo "${STATUS}" | jq -r '.result.sync_info.latest_block_height')"
    CATCHING="$(echo "${STATUS}" | jq -r '.result.sync_info.catching_up')"
    VP="$(echo "${STATUS}" | jq -r '.result.validator_info.voting_power')"
    PEERS="$(curl -sf "http://127.0.0.1:${PORT}/net_info" 2>/dev/null | jq -r '.result.n_peers' || echo "?")"
    echo "  val${i} (${MONIKER}) | rpc=127.0.0.1:${PORT} | height=${HEIGHT} | catching_up=${CATCHING} | peers=${PEERS} | voting_power=${VP}"
  else
    echo "  val${i} | rpc=127.0.0.1:${PORT} | OFFLINE"
  fi
done
