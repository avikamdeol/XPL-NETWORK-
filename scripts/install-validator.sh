#!/usr/bin/env bash
set -euo pipefail

# Non-interactive XPL Network validator installer for Ubuntu 24.04 LTS.
# Verifies binary & genesis checksums and REFUSES to generate/overwrite signing keys
# unless --confirm-key-gen is explicitly passed.
#
# Usage:
#   sudo ./scripts/install-validator.sh \
#     --binary release/v0.1.0-rc.2/xpld-v0.1.0-rc.2-linux-amd64 \
#     --checksums release/v0.1.0-rc.2/SHA256SUMS \
#     --genesis deploy/testnet-genesis/config/genesis.json \
#     --genesis-sha256 <SHA256> \
#     --moniker my-unique-validator \
#     --chain-id xpl-testnet-1 \
#     --confirm-key-gen

BINARY=""
CHECKSUMS=""
GENESIS=""
GENESIS_SHA=""
MONIKER=""
CHAIN_ID="xpl-testnet-1"
HOME_DIR="/home/xpl/.xpld"
PEERS=""
CONFIRM_KEYS="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --binary) BINARY="$2"; shift 2 ;;
    --checksums) CHECKSUMS="$2"; shift 2 ;;
    --genesis) GENESIS="$2"; shift 2 ;;
    --genesis-sha256) GENESIS_SHA="$2"; shift 2 ;;
    --moniker) MONIKER="$2"; shift 2 ;;
    --chain-id) CHAIN_ID="$2"; shift 2 ;;
    --home) HOME_DIR="$2"; shift 2 ;;
    --peers) PEERS="$2"; shift 2 ;;
    --confirm-key-gen) CONFIRM_KEYS="true"; shift ;;
    *) echo "Unknown flag: $1" >&2; exit 1 ;;
  esac
done

for req in BINARY CHECKSUMS GENESIS GENESIS_SHA MONIKER; do
  if [[ -z "${!req}" ]]; then
    echo "ERROR: missing required flag for ${req}" >&2
    exit 1
  fi
done

if [[ "${CONFIRM_KEYS}" != "true" ]]; then
  echo "BLOCKED: Refusing to initialize or generate validator signing keys without --confirm-key-gen." >&2
  echo "         Never share priv_validator_key.json between operators." >&2
  exit 2
fi

if [[ -f "${HOME_DIR}/config/priv_validator_key.json" ]]; then
  echo "BLOCKED: Existing signing key found at ${HOME_DIR}/config/priv_validator_key.json — refusing to overwrite." >&2
  exit 2
fi

echo "==> Verifying binary checksum..."
BASENAME="$(basename "${BINARY}")"
EXPECTED_BIN_SHA="$(grep "  ${BASENAME}$" "${CHECKSUMS}" | awk '{print $1}')"
ACTUAL_BIN_SHA="$(shasum -a 256 "${BINARY}" | awk '{print $1}')"
if [[ -z "${EXPECTED_BIN_SHA}" || "${EXPECTED_BIN_SHA}" != "${ACTUAL_BIN_SHA}" ]]; then
  echo "FAIL: binary SHA-256 verification failed!" >&2
  exit 1
fi

echo "==> Verifying genesis checksum and invariants..."
"$(dirname "${BASH_SOURCE[0]}")/verify-genesis.sh" "${GENESIS}" "${GENESIS_SHA}" "${CHAIN_ID}"

echo "==> Installing xpld binary..."
install -m 0755 "${BINARY}" /usr/local/bin/xpld
ln -sf /usr/local/bin/xpld /usr/local/bin/xpl

echo "==> Initializing node home (${HOME_DIR})..."
/usr/local/bin/xpld init "${MONIKER}" --chain-id "${CHAIN_ID}" --home "${HOME_DIR}"
cp "${GENESIS}" "${HOME_DIR}/config/genesis.json"
/usr/local/bin/xpld genesis validate --home "${HOME_DIR}"

if [[ -n "${PEERS}" ]]; then
  sed -i "s|persistent_peers = \".*\"|persistent_peers = \"${PEERS}\"|g" "${HOME_DIR}/config/config.toml"
fi
sed -i "s|app-db-backend = \".*\"|app-db-backend = \"pebbledb\"|g" "${HOME_DIR}/config/app.toml"
sed -i "s|minimum-gas-prices = \".*\"|minimum-gas-prices = \"0.0025uxpl\"|g" "${HOME_DIR}/config/app.toml"

echo "PASS: Validator node initialized safely. Back up ${HOME_DIR}/config/priv_validator_key.json offline before starting."
