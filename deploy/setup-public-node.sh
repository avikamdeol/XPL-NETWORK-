#!/usr/bin/env bash
set -euo pipefail

# One-command setup for a 24/7 XPL Network single-server public preview node
# paired with an existing Vercel frontend (default: https://xpl.xploreon.space).
#
# Usage (on a fresh Ubuntu 24.04 server, inside the cloned repo):
#   sudo bash deploy/setup-public-node.sh node.xpl.xploreon.space https://xpl.xploreon.space
#
# What it does:
#   1. Installs Docker + Compose plugin if missing
#   2. Generates a strong random Postgres password into deploy/.env.public (chmod 600)
#   3. Builds xpld + indexer images
#   4. Initializes a FRESH solo preview genesis (xpl-testnet-preview-1) if not already initialized
#      (NEVER overwrites an existing node database or validator key!)
#   5. Starts xpld + postgres + indexer + caddy (auto HTTPS + strict CORS)
#   6. Verifies health and prints the exact Vercel Environment Variables to paste.

API_DOMAIN="${1:-node.xpl.xploreon.space}"
FRONTEND_ORIGIN="${2:-https://xpl.xploreon.space}"
CHAIN_ID="${CHAIN_ID:-xpl-testnet-preview-1}"
MIN_GAS_PRICES="0.0025uxpl"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${SCRIPT_DIR}/.env.public"
COMPOSE_FILE="${SCRIPT_DIR}/docker-compose.public-node.yml"
COMPOSE=(docker compose -f "${COMPOSE_FILE}" --env-file "${ENV_FILE}")

echo "==> XPL Network Single-Server Setup"
echo "    API domain      : ${API_DOMAIN}"
echo "    Frontend origin : ${FRONTEND_ORIGIN}"
echo "    Chain ID        : ${CHAIN_ID}"
echo "    Note: Single-server preview node (NOT decentralized; do not confuse with xpl-testnet-1)."

if ! command -v docker >/dev/null 2>&1; then
  echo "==> Installing Docker Engine..."
  apt-get update -y
  apt-get install -y --no-install-recommends ca-certificates curl openssl
  curl -fsSL https://get.docker.com | sh
fi

if ! docker compose version >/dev/null 2>&1; then
  apt-get update -y && apt-get install -y docker-compose-plugin
fi

# Open firewall ports safely if UFW is active
if command -v ufw >/dev/null 2>&1 && ufw status | grep -q "Status: active"; then
  ufw allow 80/tcp comment "HTTP for Caddy SSL"
  ufw allow 443/tcp comment "HTTPS for XPL Public Node"
  ufw allow 26656/tcp comment "CometBFT P2P"
fi

# Create .env.public once with random Postgres password (never overwrite existing secrets)
if [[ ! -f "${ENV_FILE}" ]]; then
  PG_PASS="$(openssl rand -hex 24)"
  cat > "${ENV_FILE}" <<EOF
API_DOMAIN=${API_DOMAIN}
FRONTEND_ORIGIN=${FRONTEND_ORIGIN}
CHAIN_ID=${CHAIN_ID}
POSTGRES_PASSWORD=${PG_PASS}
XPLD_GOMEMLIMIT=1200MiB
EOF
  chmod 600 "${ENV_FILE}"
  echo "==> Created ${ENV_FILE} (chmod 600)"
else
  echo "==> Reusing existing ${ENV_FILE}"
fi

echo "==> Building Docker images (first run takes 2-5 minutes)..."
"${COMPOSE[@]}" build xpld indexer

# Ensure named volume directory is owned by the unprivileged xpl user (uid 10001)
"${COMPOSE[@]}" run --rm --user 0:0 --entrypoint sh xpld -c "mkdir -p /home/xpl/.xpld && chown -R 10001:10001 /home/xpl/.xpld"

# Initialize node volume ONLY if genesis.json does not already exist
if ! "${COMPOSE[@]}" run --rm --entrypoint sh xpld -c "test -f /home/xpl/.xpld/config/genesis.json" >/dev/null 2>&1; then
  echo "==> Initializing fresh preview genesis (${CHAIN_ID})..."
  "${COMPOSE[@]}" run --rm --entrypoint sh xpld -c "
    set -eu
    HOME_DIR=/home/xpl/.xpld
    xpld init xpl-public-1 --chain-id '${CHAIN_ID}' --home \"\$HOME_DIR\"
    xpld keys add validator --keyring-backend test --home \"\$HOME_DIR\" > \"\$HOME_DIR/validator_key_backup.txt\" 2>&1
    chmod 600 \"\$HOME_DIR/validator_key_backup.txt\"
    VAL_ADDR=\$(xpld keys show validator -a --keyring-backend test --home \"\$HOME_DIR\")
    xpld genesis add-genesis-account \"\$VAL_ADDR\" 1000000000000uxpl --home \"\$HOME_DIR\"
    xpld genesis gentx validator 500000000000uxpl \
      --chain-id '${CHAIN_ID}' \
      --moniker 'xpl-public-1' \
      --ip '127.0.0.1' \
      --commission-rate '0.10' \
      --commission-max-rate '0.20' \
      --commission-max-change-rate '0.01' \
      --min-self-delegation '1' \
      --keyring-backend test \
      --home \"\$HOME_DIR\"
    xpld genesis collect-gentxs --home \"\$HOME_DIR\"
    xpld genesis validate --home \"\$HOME_DIR\"

    # Safe internal-Docker binding + PebbleDB + REST API enabled
    sed -i 's|laddr = \"tcp://127.0.0.1:26657\"|laddr = \"tcp://0.0.0.0:26657\"|g' \"\$HOME_DIR/config/config.toml\"
    sed -i 's|timeout_commit = \"5s\"|timeout_commit = \"2s\"|g' \"\$HOME_DIR/config/config.toml\"
    sed -i 's|pprof_laddr = \"localhost:6060\"|pprof_laddr = \"\"|g' \"\$HOME_DIR/config/config.toml\"
    sed -i 's|minimum-gas-prices = \".*\"|minimum-gas-prices = \"${MIN_GAS_PRICES}\"|g' \"\$HOME_DIR/config/app.toml\"
    sed -i 's|app-db-backend = \".*\"|app-db-backend = \"pebbledb\"|g' \"\$HOME_DIR/config/app.toml\"
    sed -i 's|address = \"tcp://localhost:1317\"|address = \"tcp://0.0.0.0:1317\"|g' \"\$HOME_DIR/config/app.toml\"
    sed -i '/^\[api\]/,/^\[/{s/^enable = false/enable = true/;}' \"\$HOME_DIR/config/app.toml\"
    sed -i '/^\[grpc\]/,/^\[/{s/^enable = true/enable = false/;}' \"\$HOME_DIR/config/app.toml\"
    echo 'Initialized validator address:' \"\$VAL_ADDR\"
  "
  echo "==> IMPORTANT: Back up your validator mnemonic from the xpld volume offline and never share it."
else
  echo "==> Existing genesis.json found; preserving chain state and validator keys."
fi

echo "==> Starting xpld, postgres, indexer, and caddy..."
"${COMPOSE[@]}" up -d

echo "==> Waiting for services..."
sleep 12
"${COMPOSE[@]}" ps

cat <<EOF

====================================================================
DONE! Now add these 5 Environment Variables in Vercel:
  Project -> Settings -> Environment Variables -> Redeploy

  VITE_CHAIN_ID    = ${CHAIN_ID}
  VITE_CHAIN_NAME  = XPL Network Preview (24/7)
  VITE_RPC_URL     = https://${API_DOMAIN}/rpc
  VITE_REST_URL    = https://${API_DOMAIN}/api
  VITE_INDEXER_URL = https://${API_DOMAIN}/indexer

Quick checks (after your DNS A record for ${API_DOMAIN} propagates):
  curl -s https://${API_DOMAIN}/health
  curl -s https://${API_DOMAIN}/rpc/status | head -c 300
  curl -s https://${API_DOMAIN}/indexer/health
====================================================================
EOF
