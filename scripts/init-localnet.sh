#!/usr/bin/env bash
set -euo pipefail

# Initializes a disposable XPL Network localnet (single or 3-validator multi).
# WARNING: Uses --keyring-backend test and local loopback ports ONLY.
# Never use these keys, mnemonics, or settings for any public/real-value network.

MODE="${1:-single}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${ROOT_DIR}/bin/xpld"
CHAIN_ID="xpl-local-1"
BASE_DIR="${ROOT_DIR}/.localnet"
DENOM="uxpl"
MIN_GAS_PRICES="0.0025uxpl"

if [[ ! -x "${BIN}" ]]; then
  echo "ERROR: ${BIN} not found. Run 'make build' first." >&2
  exit 1
fi

if [[ "${MODE}" != "single" && "${MODE}" != "multi" ]]; then
  echo "Usage: $0 [single|multi]" >&2
  exit 1
fi

rm -rf "${BASE_DIR}"
mkdir -p "${BASE_DIR}"

if [[ "${MODE}" == "single" ]]; then
  NODE_COUNT=1
else
  NODE_COUNT=3
fi

echo "==> Initializing XPL Network localnet (mode=${MODE}, validators=${NODE_COUNT}, chain_id=${CHAIN_ID})"
echo "    NOTE: Multiple validators on one host do NOT provide real decentralization."

# Ports for val0, val1, val2 (strictly bound to 127.0.0.1)
P2P_PORTS=(26656 26666 26676)
RPC_PORTS=(26657 26667 26677)
PROXY_PORTS=(26658 26668 26678)
API_PORTS=(1317 1327 1337)
GRPC_PORTS=(9090 9092 9094)
PPROF_PORTS=(6060 6061 6062)

# Step 1: Initialize validator homes and create disposable test keys
for ((i=0; i<NODE_COUNT; i++)); do
  HOME_DIR="${BASE_DIR}/val${i}"
  MONIKER="xpl-val${i}"

  "${BIN}" init "${MONIKER}" --chain-id "${CHAIN_ID}" --home "${HOME_DIR}" >/dev/null 2>&1
  "${BIN}" keys add "val${i}" --keyring-backend test --home "${HOME_DIR}" > "${HOME_DIR}/key_info.txt" 2>&1
  chmod 600 "${HOME_DIR}/key_info.txt"
done

# Create an extra test user key on val0 for transaction testing
"${BIN}" keys add "alice" --keyring-backend test --home "${BASE_DIR}/val0" > "${BASE_DIR}/val0/alice_key_info.txt" 2>&1
"${BIN}" keys add "bob" --keyring-backend test --home "${BASE_DIR}/val0" > "${BASE_DIR}/val0/bob_key_info.txt" 2>&1
chmod 600 "${BASE_DIR}/val0/alice_key_info.txt" "${BASE_DIR}/val0/bob_key_info.txt"

# Step 2: Populate genesis accounts on val0 (authoritative builder)
VAL0_HOME="${BASE_DIR}/val0"

for ((i=0; i<NODE_COUNT; i++)); do
  ADDR="$("${BIN}" keys show "val${i}" -a --keyring-backend test --home "${BASE_DIR}/val${i}")"
  # 1,000,000 XPL = 1,000,000,000,000 uxpl per validator
  "${BIN}" genesis add-genesis-account "${ADDR}" "1000000000000${DENOM}" --home "${VAL0_HOME}"
done

ALICE_ADDR="$("${BIN}" keys show "alice" -a --keyring-backend test --home "${VAL0_HOME}")"
BOB_ADDR="$("${BIN}" keys show "bob" -a --keyring-backend test --home "${VAL0_HOME}")"
# 10,000 XPL for alice, 1,000 XPL for bob
"${BIN}" genesis add-genesis-account "${ALICE_ADDR}" "10000000000${DENOM}" --home "${VAL0_HOME}"
"${BIN}" genesis add-genesis-account "${BOB_ADDR}" "1000000000${DENOM}" --home "${VAL0_HOME}"

# Step 3: Create gentx for each validator and collect into val0
mkdir -p "${VAL0_HOME}/config/gentx"
for ((i=0; i<NODE_COUNT; i++)); do
  HOME_DIR="${BASE_DIR}/val${i}"
  if (( i > 0 )); then
    cp "${VAL0_HOME}/config/genesis.json" "${HOME_DIR}/config/genesis.json"
  fi
  # Self-bond 500,000 XPL = 500,000,000,000 uxpl
  "${BIN}" genesis gentx "val${i}" "500000000000${DENOM}" \
    --chain-id "${CHAIN_ID}" \
    --moniker "xpl-val${i}" \
    --ip "127.0.0.1" \
    --commission-rate "0.10" \
    --commission-max-rate "0.20" \
    --commission-max-change-rate "0.01" \
    --min-self-delegation "1" \
    --keyring-backend test \
    --home "${HOME_DIR}" >/dev/null 2>&1

  if (( i > 0 )); then
    cp "${HOME_DIR}/config/gentx/"*.json "${VAL0_HOME}/config/gentx/"
  fi
done

"${BIN}" genesis collect-gentxs --home "${VAL0_HOME}" >/dev/null 2>&1

# Step 4: Validate genesis
"${BIN}" genesis validate --home "${VAL0_HOME}"

# Step 5: Verify disabled inflation & uxpl bond denom in genesis.json
BOND_DENOM="$(jq -r '.app_state.staking.params.bond_denom' "${VAL0_HOME}/config/genesis.json")"
INF_MAX="$(jq -r '.app_state.mint.params.inflation_max' "${VAL0_HOME}/config/genesis.json")"
if [[ "${BOND_DENOM}" != "uxpl" ]]; then
  echo "ERROR: expected bond_denom=uxpl, got ${BOND_DENOM}" >&2
  exit 1
fi
if [[ "${INF_MAX}" != "0.000000000000000000" ]]; then
  echo "ERROR: expected inflation_max=0, got ${INF_MAX}" >&2
  exit 1
fi

# Step 6: Distribute final genesis and build persistent_peers list
PEERS=""
for ((i=0; i<NODE_COUNT; i++)); do
  NODE_ID="$("${BIN}" comet show-node-id --home "${BASE_DIR}/val${i}")"
  ENTRY="${NODE_ID}@127.0.0.1:${P2P_PORTS[$i]}"
  if [[ -z "${PEERS}" ]]; then
    PEERS="${ENTRY}"
  else
    PEERS="${PEERS},${ENTRY}"
  fi
done

# Step 7: Configure each node safely (loopback-only RPC/API/gRPC, distinct ports)
for ((i=0; i<NODE_COUNT; i++)); do
  HOME_DIR="${BASE_DIR}/val${i}"
  if (( i > 0 )); then
    cp "${VAL0_HOME}/config/genesis.json" "${HOME_DIR}/config/genesis.json"
  fi

  CONFIG_TOML="${HOME_DIR}/config/config.toml"
  APP_TOML="${HOME_DIR}/config/app.toml"
  CLIENT_TOML="${HOME_DIR}/config/client.toml"

  # Build peer list excluding self
  SELF_ID="$("${BIN}" comet show-node-id --home "${HOME_DIR}")"
  NODE_PEERS="$(echo "${PEERS}" | tr ',' '\n' | grep -v "^${SELF_ID}@" | paste -sd, - || true)"

  # CometBFT config.toml (macOS BSD sed compatible)
  sed -i '' "s|laddr = \"tcp://0.0.0.0:26656\"|laddr = \"tcp://127.0.0.1:${P2P_PORTS[$i]}\"|g" "${CONFIG_TOML}"
  sed -i '' "s|laddr = \"tcp://127.0.0.1:26657\"|laddr = \"tcp://127.0.0.1:${RPC_PORTS[$i]}\"|g" "${CONFIG_TOML}"
  sed -i '' "s|proxy_app = \"tcp://127.0.0.1:26658\"|proxy_app = \"tcp://127.0.0.1:${PROXY_PORTS[$i]}\"|g" "${CONFIG_TOML}"
  sed -i '' "s|pprof_laddr = \"localhost:6060\"|pprof_laddr = \"127.0.0.1:${PPROF_PORTS[$i]}\"|g" "${CONFIG_TOML}"
  sed -i '' "s|persistent_peers = \"\"|persistent_peers = \"${NODE_PEERS}\"|g" "${CONFIG_TOML}"
  sed -i '' "s|allow_duplicate_ip = false|allow_duplicate_ip = true|g" "${CONFIG_TOML}"
  sed -i '' "s|addr_book_strict = true|addr_book_strict = false|g" "${CONFIG_TOML}"
  sed -i '' "s|timeout_commit = \"5s\"|timeout_commit = \"2s\"|g" "${CONFIG_TOML}"

  # app.toml: min gas prices + pebbledb backend + loopback API/gRPC
  sed -i '' "s|minimum-gas-prices = \".*\"|minimum-gas-prices = \"${MIN_GAS_PRICES}\"|g" "${APP_TOML}"
  sed -i '' "s|app-db-backend = \".*\"|app-db-backend = \"pebbledb\"|g" "${APP_TOML}"
  sed -i '' "s|address = \"tcp://localhost:1317\"|address = \"tcp://127.0.0.1:${API_PORTS[$i]}\"|g" "${APP_TOML}"
  sed -i '' "s|address = \"localhost:9090\"|address = \"127.0.0.1:${GRPC_PORTS[$i]}\"|g" "${APP_TOML}"
  # Enable REST API on val0 only for local inspection (still loopback only)
  if (( i == 0 )); then
    sed -i '' '/^\[api\]/,/^\[/{s/^enable = false/enable = true/;}' "${APP_TOML}"
  fi

  # client.toml
  if [[ -f "${CLIENT_TOML}" ]]; then
    sed -i '' "s|chain-id = \".*\"|chain-id = \"${CHAIN_ID}\"|g" "${CLIENT_TOML}"
    sed -i '' "s|node = \".*\"|node = \"tcp://127.0.0.1:${RPC_PORTS[$i]}\"|g" "${CLIENT_TOML}"
  fi
done

echo "${MODE}" > "${BASE_DIR}/mode"
echo "==> Localnet initialized successfully!"
echo "    Genesis sha256: $(shasum -a 256 "${VAL0_HOME}/config/genesis.json" | awk '{print $1}')"
echo "    bond_denom:     ${BOND_DENOM}"
echo "    inflation_max:  ${INF_MAX}"
echo "    alice:          ${ALICE_ADDR}"
echo "    bob:            ${BOB_ADDR}"
echo "    Run './scripts/start-localnet.sh ${MODE}' to start."
