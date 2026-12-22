#!/usr/bin/env bash
set -euo pipefail

# End-to-end transaction verification for XPL Network localnet (Milestone 3).
# Verifies:
#   1. Native uxpl balances & supply queries
#   2. Valid bank transfer (alice -> bob) with fee deduction & exact balance conservation
#   3. Rejection of invalid address
#   4. Rejection of insufficient funds
#   5. Rejection of invalid sequence number
#   6. Rejection of insufficient fee

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${ROOT_DIR}/bin/xpld"
VAL0_HOME="${ROOT_DIR}/.localnet/val0"
CHAIN_ID="xpl-local-1"
NODE="tcp://127.0.0.1:26657"

ALICE="$("${BIN}" keys show alice -a --keyring-backend test --home "${VAL0_HOME}")"
BOB="$("${BIN}" keys show bob -a --keyring-backend test --home "${VAL0_HOME}")"

get_uxpl_balance() {
  local addr="$1"
  "${BIN}" query bank balance "${addr}" uxpl --node "${NODE}" -o json | jq -r '.balance.amount'
}

echo "==> 1. Initial balances & supply"
ALICE_BEFORE="$(get_uxpl_balance "${ALICE}")"
BOB_BEFORE="$(get_uxpl_balance "${BOB}")"
SUPPLY_BEFORE="$("${BIN}" query bank total-supply --node "${NODE}" -o json | jq -r '.supply[] | select(.denom=="uxpl") | .amount')"
echo "    alice=${ALICE_BEFORE} uxpl, bob=${BOB_BEFORE} uxpl, supply=${SUPPLY_BEFORE} uxpl"

SEND_AMT=1000000   # 1 XPL
FEE_AMT=1000       # 0.001 XPL (> 0.0025 * 200000 gas)

echo "==> 2. Sending ${SEND_AMT} uxpl (1 XPL) from alice -> bob (fee=${FEE_AMT} uxpl)"
TX_RES="$("${BIN}" tx bank send alice "${BOB}" "${SEND_AMT}uxpl" \
  --chain-id "${CHAIN_ID}" \
  --node "${NODE}" \
  --home "${VAL0_HOME}" \
  --keyring-backend test \
  --gas 200000 \
  --fees "${FEE_AMT}uxpl" \
  --broadcast-mode sync \
  --yes \
  -o json)"
TX_HASH="$(echo "${TX_RES}" | jq -r '.txhash')"
TX_CODE="$(echo "${TX_RES}" | jq -r '.code')"
echo "    txhash=${TX_HASH}, checktx_code=${TX_CODE}"
if [[ "${TX_CODE}" != "0" ]]; then
  echo "ERROR: CheckTx failed: ${TX_RES}" >&2
  exit 1
fi

sleep 4

COMMIT_RES="$("${BIN}" query tx "${TX_HASH}" --node "${NODE}" -o json)"
COMMIT_CODE="$(echo "${COMMIT_RES}" | jq -r '.code')"
COMMIT_HEIGHT="$(echo "${COMMIT_RES}" | jq -r '.height')"
if [[ "${COMMIT_CODE}" != "0" ]]; then
  echo "ERROR: DeliverTx failed: ${COMMIT_RES}" >&2
  exit 1
fi
echo "    Committed at height=${COMMIT_HEIGHT} (code=0)"

ALICE_AFTER="$(get_uxpl_balance "${ALICE}")"
BOB_AFTER="$(get_uxpl_balance "${BOB}")"
SUPPLY_AFTER="$("${BIN}" query bank total-supply --node "${NODE}" -o json | jq -r '.supply[] | select(.denom=="uxpl") | .amount')"

EXPECTED_ALICE=$((ALICE_BEFORE - SEND_AMT - FEE_AMT))
EXPECTED_BOB=$((BOB_BEFORE + SEND_AMT))
echo "    alice: ${ALICE_BEFORE} -> ${ALICE_AFTER} (expected ${EXPECTED_ALICE})"
echo "    bob:   ${BOB_BEFORE} -> ${BOB_AFTER} (expected ${EXPECTED_BOB})"
echo "    supply: ${SUPPLY_BEFORE} -> ${SUPPLY_AFTER} (expected unchanged: 0% inflation)"

if [[ "${ALICE_AFTER}" != "${EXPECTED_ALICE}" ]]; then
  echo "ERROR: alice balance mismatch!" >&2
  exit 1
fi
if [[ "${BOB_AFTER}" != "${EXPECTED_BOB}" ]]; then
  echo "ERROR: bob balance mismatch!" >&2
  exit 1
fi
if [[ "${SUPPLY_AFTER}" != "${SUPPLY_BEFORE}" ]]; then
  echo "ERROR: supply changed unexpectedly with 0% inflation!" >&2
  exit 1
fi

echo "==> 3. Testing invalid address rejection"
if "${BIN}" tx bank send alice "invalid1address" "100uxpl" \
  --chain-id "${CHAIN_ID}" --node "${NODE}" --home "${VAL0_HOME}" \
  --keyring-backend test --fees "1000uxpl" --yes >/dev/null 2>&1; then
  echo "ERROR: invalid address was accepted!" >&2
  exit 1
fi
echo "    PASS: invalid address rejected"

echo "==> 4. Testing insufficient funds rejection"
INSUF_RES="$("${BIN}" tx bank send bob "${ALICE}" "99999999999999uxpl" \
  --chain-id "${CHAIN_ID}" --node "${NODE}" --home "${VAL0_HOME}" \
  --keyring-backend test --gas 200000 --fees "1000uxpl" --broadcast-mode sync --yes -o json 2>&1 || true)"
if echo "${INSUF_RES}" | jq -e '.code == 0' >/dev/null 2>&1; then
  echo "ERROR: insufficient funds tx passed CheckTx!" >&2
  exit 1
fi
echo "    PASS: insufficient funds rejected"

echo "==> 5. Testing insufficient fee rejection"
LOWFEE_RES="$("${BIN}" tx bank send alice "${BOB}" "100uxpl" \
  --chain-id "${CHAIN_ID}" --node "${NODE}" --home "${VAL0_HOME}" \
  --keyring-backend test --gas 200000 --fees "1uxpl" --broadcast-mode sync --yes -o json 2>&1 || true)"
if echo "${LOWFEE_RES}" | jq -e '.code == 0' >/dev/null 2>&1; then
  echo "ERROR: insufficient fee tx passed CheckTx!" >&2
  exit 1
fi
echo "    PASS: insufficient fee rejected"

echo "==> 6. Testing bad sequence number rejection"
BADSEQ_RES="$("${BIN}" tx bank send alice "${BOB}" "100uxpl" \
  --chain-id "${CHAIN_ID}" --node "${NODE}" --home "${VAL0_HOME}" \
  --keyring-backend test --sequence 999 --gas 200000 --fees "1000uxpl" --broadcast-mode sync --yes -o json 2>&1 || true)"
if echo "${BADSEQ_RES}" | jq -e '.code == 0' >/dev/null 2>&1; then
  echo "ERROR: bad sequence tx passed CheckTx!" >&2
  exit 1
fi
echo "    PASS: bad sequence number rejected"

echo "==> ALL END-TO-END TRANSACTION CHECKS PASSED!"
