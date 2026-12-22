# Testnet Operations Runbook (`docs/TESTNET_OPERATIONS.md`)

## Launching a Public Testnet (`xpl-testnet-1`)

1. Generate reproducible genesis with `scripts/gen-testnet-genesis.sh <chain-id> <genesis-time-iso>`.
2. Collect signed `gentx` files from **independent** validator operators (never share validator private keys).
3. Run `xpld genesis collect-gentxs` and `xpld genesis validate`.
4. Publish `genesis.json`, SHA-256 checksum, `persistent_peers`, `seeds`, RPC/REST endpoints, and binary checksums.
5. Keep `mint.params.inflation_max = 0.000000000000000000` unless running a documented experiment.

## Routine Operations
- **Monitor:** Prometheus (`deploy/monitoring/prometheus.yml`) + alert rules (`alerts.yml`) for missed blocks, node halt, peer drop, indexer lag, disk > 80%, and API 5xx spikes.
- **Indexer Recovery:** Stop indexer, truncate tables (or restore latest `pg_dump`), restart — it resumes automatically and supports `/api/v1/reconcile` against authoritative CometBFT RPC.
- **Upgrades:** Submit an `x/gov` `MsgSoftwareUpgrade` plan, register the store migration in `app/upgrades.go`, build tagged binary, coordinate validator cutover at upgrade height.
- **Incident Response:** Pause faucet first on abuse; halt RPC edge on DDoS without stopping validator P2P; coordinate emergency security patches privately via `SECURITY.md`.
