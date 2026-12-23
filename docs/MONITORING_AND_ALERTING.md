# Monitoring & Alerting (`docs/MONITORING_AND_ALERTING.md`)

## Live Dashboards & Configs
- **Web Status Page (`apps/web` → Status tab):** Polls `val0`, `val1`, `val2` RPCs, REST API, Indexer (`/indexer/health`), and Faucet (`/faucet/health`) live — never displays green for unchecked/offline services.
- **Prometheus & Alert Rules:** `deploy/monitoring/prometheus.yml` and `deploy/monitoring/alerts.yml` (activated via `docker compose --profile monitoring -f deploy/docker-compose.testnet.yml up -d`).
- **Automated 14-Day Soak Recorder:** `scripts/soak-monitor.sh` captures real live JSONL metrics (block height, RPC latency ms, peers, catching_up, inflation, supply, indexer lag, faucet health, root disk %) and writes daily Markdown reports (`daily-report-YYYY-MM-DD.md`).

## Operational Alert Targets
- Validator / RPC node unreachable > 1m (`critical`).
- Chain halt (no new block height > 30s) (`critical`).
- Indexer down > 2m or lag > 100 blocks (`warning`).
- Faucet down > 2m (`warning`).
- Root disk utilization > 80% (`warning`), > 90% (`critical`).

> **Status:** 14-day continuous soak test is **NOT TESTED** — run `scripts/soak-monitor.sh` on the deployed public testnet for 14 full days before marking stability verified.
