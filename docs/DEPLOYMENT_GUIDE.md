# Deployment Guide (`docs/DEPLOYMENT_GUIDE.md`)

> **Honest Status:** All Dockerfiles, Compose files, reverse-proxy configs, and monitoring configs under `deploy/` are complete templates. **Docker and PostgreSQL are not installed on the current macOS workstation, and no public domain/cloud server is configured — therefore nothing is publicly deployed yet.**

## Environment Separation

1. **Localnet (`xpl-local-1`):** Loopback-only (`127.0.0.1`) via `./scripts/init-localnet.sh multi && ./scripts/start-localnet.sh multi`.
2. **Docker Localnet:** `docker compose -f deploy/docker-compose.localnet.yml up --build` (runs 3 validators, PostgreSQL 16, indexer, faucet, frontend, Prometheus, Grafana).
3. **Public Testnet (`xpl-testnet-1`):** Separate cloud servers per validator + dedicated public RPC/API/indexer/faucet host using `deploy/docker-compose.testnet.yml`, `deploy/caddy/Caddyfile` (HTTPS + rate limits), and `scripts/gen-testnet-genesis.sh`.
4. **Mainnet:** **Blocked** pending audit, legal/ticker resolution, and explicit approval.

## Clean-Machine Deployment Steps (Public Testnet RPC/Explorer/Faucet Host)

```bash
# 1. Clone repo on hardened Ubuntu 24.04 server (Docker + Compose plugin installed)
git clone <YOUR_REPO_URL> xpl-network && cd xpl-network

# 2. Copy and edit environment file (NEVER commit .env)
cp deploy/.env.testnet.example deploy/.env.testnet
# Set DOMAIN, CHAIN_ID, POSTGRES_PASSWORD, FAUCET_MNEMONIC (low-value testnet key only),
# ALLOWED_ORIGINS, and CAPTCHA_SECRET_KEY.

# 3. Place verified reproducible genesis.json in deploy/testnet-config/genesis.json
# Verify SHA-256 matches the published hash!

# 4. Launch public infrastructure stack
docker compose --env-file deploy/.env.testnet -f deploy/docker-compose.testnet.yml up -d --build

# 5. Verify health endpoints
curl -sf https://api.<DOMAIN>/health
curl -sf https://rpc.<DOMAIN>/status | jq .result.sync_info
curl -sf https://faucet.<DOMAIN>/health
```

## Security Requirements for Public Deployment
- Firewall validators so **only P2P (`26656`)** is reachable (ideally only from sentry nodes).
- Never expose `pprof`, `unsafe`, or unrestricted validator RPC to the internet.
- Terminate TLS at Caddy/Nginx with HSTS, CSP, `X-Frame-Options: DENY`, and rate limiting.
- Back up PostgreSQL daily (`pg_dump`) and remember: **PostgreSQL is non-authoritative** and can always be wiped and re-indexed from height `1`.
