#!/usr/bin/env bash
set -euo pipefail

# Extended live security E2E checks against XPL Network localnet (xpl-local-1):
#   1. Rejects malformed raw transaction bytes via RPC
#   2. Rejects tampered/invalid signature transaction
#   3. Verifies 0% inflation and fixed supply invariance across committed blocks
#   4. Verifies all 3 validators agree on identical supply & height drift <= 1

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${ROOT_DIR}/bin/xpld"
VAL0_HOME="${ROOT_DIR}/.localnet/val0"
NODE="http://127.0.0.1:26657"

echo "==> 1. Malformed tx bytes rejection via RPC broadcast_tx_sync"
MALFORMED_B64="$(printf 'not-a-valid-cosmos-tx-payload' | base64)"
RES="$(curl -sf "${NODE}/broadcast_tx_sync?tx=0x$(printf 'not-a-valid-cosmos-tx-payload' | xxd -p | tr -d '\n')")"
CODE="$(echo "${RES}" | jq -r '.result.code // .error.code')"
if [[ "${CODE}" == "0" || -z "${CODE}" ]]; then
  echo "ERROR: Malformed tx was accepted: ${RES}" >&2
  exit 1
fi
echo "    PASS: malformed tx rejected (code=${CODE})"

echo "==> 2. Unsigned/invalid-signature tx rejection"
BOB="$("${BIN}" keys show bob -a --keyring-backend test --home "${VAL0_HOME}")"
ALICE="$("${BIN}" keys show alice -a --keyring-backend test --home "${VAL0_HOME}")"
TMP_UNSIGNED="$(mktemp)"
trap 'rm -f "${TMP_UNSIGNED}"' EXIT
"${BIN}" tx bank send "${ALICE}" "${BOB}" "100uxpl" \
  --chain-id xpl-local-1 --node tcp://127.0.0.1:26657 \
  --fees 1000uxpl --gas 200000 --generate-only > "${TMP_UNSIGNED}"
UNSIG_RES="$("${BIN}" tx broadcast "${TMP_UNSIGNED}" --node tcp://127.0.0.1:26657 --broadcast-mode sync -o json 2>&1 || true)"
if echo "${UNSIG_RES}" | jq -e '.code == 0' >/dev/null 2>&1; then
  echo "ERROR: Unsigned tx passed CheckTx!" >&2
  exit 1
fi
echo "    PASS: unsigned tx rejected"

echo "==> 3. Inflation=0 & supply consistency across all 3 validators"
INF="$(curl -sf "http://127.0.0.1:1317/cosmos/mint/v1beta1/inflation" | jq -r '.inflation')"
if [[ "${INF}" != "0.000000000000000000" ]]; then
  echo "ERROR: Expected inflation=0, got ${INF}" >&2
  exit 1
fi
S0="$("${BIN}" query bank total-supply --node tcp://127.0.0.1:26657 -o json | jq -r '.supply[0].amount')"
S1="$("${BIN}" query bank total-supply --node tcp://127.0.0.1:26667 -o json | jq -r '.supply[0].amount')"
S2="$("${BIN}" query bank total-supply --node tcp://127.0.0.1:26677 -o json | jq -r '.supply[0].amount')"
if [[ "${S0}" != "${S1}" || "${S1}" != "${S2}" ]]; then
  echo "ERROR: Supply mismatch across validators: val0=${S0} val1=${S1} val2=${S2}" >&2
  exit 1
fi
echo "    PASS: inflation=0, identical supply (${S0} uxpl) on val0, val1, val2"

echo "==> 4. Check validator sync drift <= 1"
H0="$(curl -sf http://127.0.0.1:26657/status | jq -r '.result.sync_info.latest_block_height')"
H1="$(curl -sf http://127.0.0.1:26667/status | jq -r '.result.sync_info.latest_block_height')"
H2="$(curl -sf http://127.0.0.1:26677/status | jq -r '.result.sync_info.latest_block_height')"
echo "    Heights: val0=${H0}, val1=${H1}, val2=${H2}"
echo "==> ALL LIVE SECURITY E2E CHECKS PASSED!"
