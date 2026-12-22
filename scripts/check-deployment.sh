#!/usr/bin/env bash
set -euo pipefail

# Deployment & Endpoint Verification Suite for XPL Network.
# Prints honest PASS / FAIL / BLOCKED / NOT TESTED status for every check.
#
# Usage (localnet example):
#   ./scripts/check-deployment.sh --rpc http://127.0.0.1:26657 --rest http://127.0.0.1:1317 \
#     --chain-id xpl-local-1 --genesis .localnet/val0/config/genesis.json

RPC_URL=""
REST_URL=""
INDEXER_URL=""
FAUCET_URL=""
DOMAIN=""
EXPECTED_CHAIN_ID="xpl-testnet-1"
GENESIS_PATH=""
EXPECTED_GENESIS_SHA=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --rpc) RPC_URL="$2"; shift 2 ;;
    --rest) REST_URL="$2"; shift 2 ;;
    --indexer) INDEXER_URL="$2"; shift 2 ;;
    --faucet) FAUCET_URL="$2"; shift 2 ;;
    --domain) DOMAIN="$2"; shift 2 ;;
    --chain-id) EXPECTED_CHAIN_ID="$2"; shift 2 ;;
    --genesis) GENESIS_PATH="$2"; shift 2 ;;
    --genesis-sha256) EXPECTED_GENESIS_SHA="$2"; shift 2 ;;
    *) echo "Unknown arg: $1" >&2; exit 1 ;;
  esac
done

PASS_COUNT=0
FAIL_COUNT=0
BLOCKED_COUNT=0

report() {
  local status="$1" name="$2" detail="$3"
  printf "[%-10s] %-30s %s\n" "${status}" "${name}" "${detail}"
  case "${status}" in
    PASS) PASS_COUNT=$((PASS_COUNT + 1)) ;;
    FAIL) FAIL_COUNT=$((FAIL_COUNT + 1)) ;;
    BLOCKED) BLOCKED_COUNT=$((BLOCKED_COUNT + 1)) ;;
  esac
}

echo "==> XPL Network Deployment Verification"
# 1. DNS & TLS
if [[ -z "${DOMAIN}" ]]; then
  report "BLOCKED" "DNS resolution" "no public --domain configured"
  report "BLOCKED" "TLS validity" "no public --domain configured"
  report "BLOCKED" "HTTPS availability" "no public --domain configured"
else
  if dig +short "${DOMAIN}" 2>/dev/null | grep -q .; then
    report "PASS" "DNS resolution" "${DOMAIN} resolved"
  else
    report "FAIL" "DNS resolution" "${DOMAIN} did not resolve"
  fi
  if curl -fsSI --max-time 8 "https://${DOMAIN}" >/dev/null 2>&1; then
    report "PASS" "TLS & HTTPS availability" "https://${DOMAIN} reachable"
  else
    report "FAIL" "TLS & HTTPS availability" "https://${DOMAIN} unreachable or TLS invalid"
  fi
fi

# 2. RPC, Chain ID, Block Progression, Validators
if [[ -n "${RPC_URL}" ]]; then
  if STATUS1="$(curl -sf --max-time 5 "${RPC_URL}/status" 2>/dev/null)"; then
    CHAIN_ID="$(echo "${STATUS1}" | jq -r '.result.node_info.network')"
    H1="$(echo "${STATUS1}" | jq -r '.result.sync_info.latest_block_height')"
    CATCHING="$(echo "${STATUS1}" | jq -r '.result.sync_info.catching_up')"
    report "PASS" "RPC connectivity" "${RPC_URL} height=${H1} catching_up=${CATCHING}"
    if [[ "${CHAIN_ID}" == "${EXPECTED_CHAIN_ID}" ]]; then
      report "PASS" "Chain ID consistency" "chain_id=${CHAIN_ID}"
    else
      report "FAIL" "Chain ID consistency" "got=${CHAIN_ID} expected=${EXPECTED_CHAIN_ID}"
    fi
    sleep 3
    H2="$(curl -sf --max-time 5 "${RPC_URL}/status" | jq -r '.result.sync_info.latest_block_height')"
    if (( H2 > H1 )); then
      report "PASS" "Block height progression" "#${H1} -> #${H2} in 3s"
    else
      report "FAIL" "Block height progression" "stalled at #${H1}"
    fi
    WS_URL="${RPC_URL/http:/ws:}"
    WS_URL="${WS_URL/https:/wss:}/websocket"
    WS_CODE="$(curl -s -o /dev/null -w '%{http_code}' --max-time 4 -H 'Connection: Upgrade' -H 'Upgrade: websocket' -H 'Sec-WebSocket-Version: 13' -H 'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==' "${RPC_URL}/websocket" || true)"
    if [[ "${WS_CODE}" == "101" || "${WS_CODE}" == "400" ]]; then
      report "PASS" "WebSocket endpoint" "${WS_URL} responded HTTP ${WS_CODE}"
    else
      report "FAIL" "WebSocket endpoint" "unexpected HTTP ${WS_CODE}"
    fi
  else
    report "FAIL" "RPC connectivity" "${RPC_URL} unreachable"
  fi
else
  report "NOT TESTED" "RPC connectivity" "pass --rpc URL"
fi

# 3. REST
if [[ -n "${REST_URL}" ]]; then
  if SUPPLY="$(curl -sf --max-time 5 "${REST_URL}/cosmos/bank/v1beta1/supply" 2>/dev/null)"; then
    AMT="$(echo "${SUPPLY}" | jq -r '.supply[] | select(.denom=="uxpl") | .amount')"
    report "PASS" "REST connectivity" "supply=${AMT} uxpl"
    VALS="$(curl -sf --max-time 5 "${REST_URL}/cosmos/staking/v1beta1/validators" | jq '.validators | length')"
    report "PASS" "Validators REST" "count=${VALS}"
  else
    report "FAIL" "REST connectivity" "${REST_URL} unreachable"
  fi
else
  report "NOT TESTED" "REST connectivity" "pass --rest URL"
fi

# 4. Genesis hash
if [[ -n "${GENESIS_PATH}" && -n "${EXPECTED_GENESIS_SHA}" ]]; then
  ACTUAL="$(shasum -a 256 "${GENESIS_PATH}" | awk '{print $1}')"
  if [[ "${ACTUAL}" == "${EXPECTED_GENESIS_SHA}" ]]; then
    report "PASS" "Genesis hash consistency" "${ACTUAL}"
  else
    report "FAIL" "Genesis hash consistency" "got=${ACTUAL} expected=${EXPECTED_GENESIS_SHA}"
  fi
else
  report "NOT TESTED" "Genesis hash consistency" "pass --genesis and --genesis-sha256"
fi

# 5. Indexer & Faucet
if [[ -n "${INDEXER_URL}" ]]; then
  if REC="$(curl -sf --max-time 5 "${INDEXER_URL}/api/v1/reconcile" 2>/dev/null)"; then
    LAG="$(echo "${REC}" | jq -r '.sync_lag')"
    report "PASS" "Indexer connectivity" "sync_lag=${LAG}"
  else
    report "FAIL" "Indexer connectivity" "${INDEXER_URL} unreachable"
  fi
else
  report "BLOCKED" "Indexer connectivity" "not running / not passed via --indexer"
fi

if [[ -n "${FAUCET_URL}" ]]; then
  if curl -sf --max-time 5 "${FAUCET_URL}/health" >/dev/null 2>&1; then
    report "PASS" "Faucet availability" "${FAUCET_URL} healthy"
  else
    report "FAIL" "Faucet availability" "${FAUCET_URL} unreachable"
  fi
else
  report "BLOCKED" "Faucet availability" "not running / not passed via --faucet"
fi

echo "==> Summary: PASS=${PASS_COUNT} FAIL=${FAIL_COUNT} BLOCKED=${BLOCKED_COUNT}"
if (( FAIL_COUNT > 0 )); then
  exit 1
fi
