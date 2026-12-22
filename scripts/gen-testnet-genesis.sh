#!/usr/bin/env bash
set -euo pipefail

# Generates a reproducible public testnet genesis skeleton with 0% inflation
# and uxpl base denom. Operators then submit independent gentx files!

CHAIN_ID="${1:-xpl-testnet-1}"
GENESIS_TIME="${2:-2027-01-01T00:00:00Z}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${ROOT_DIR}/bin/xpld"
OUT_DIR="${3:-${ROOT_DIR}/deploy/testnet-genesis}"

if [[ "${CHAIN_ID}" == *"mainnet"* ]]; then
  echo "ERROR: refusing to generate mainnet genesis with testnet helper." >&2
  exit 1
fi
if [[ ! -x "${BIN}" ]]; then
  echo "ERROR: ${BIN} not found. Run 'make build' first." >&2
  exit 1
fi

mkdir -p "${OUT_DIR}"
"${BIN}" init "xpl-testnet-genesis-builder" --chain-id "${CHAIN_ID}" --home "${OUT_DIR}" >/dev/null 2>&1
jq --arg t "${GENESIS_TIME}" '.genesis_time = $t' "${OUT_DIR}/config/genesis.json" > "${OUT_DIR}/config/genesis.tmp"
mv "${OUT_DIR}/config/genesis.tmp" "${OUT_DIR}/config/genesis.json"

"${BIN}" genesis validate --home "${OUT_DIR}" || true
echo "==> Testnet genesis skeleton created at ${OUT_DIR}/config/genesis.json"
echo "    SHA-256: $(shasum -a 256 "${OUT_DIR}/config/genesis.json" | awk '{print $1}')"
echo "    Next: add funded testnet/faucet accounts, collect independent operator gentxs, run 'xpld genesis collect-gentxs' and 'xpld genesis validate'."
