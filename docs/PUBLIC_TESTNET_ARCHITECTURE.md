# Public Testnet Architecture (`docs/PUBLIC_TESTNET_ARCHITECTURE.md`)

**Target Chain ID:** `xpl-testnet-1` · **Status:** **Design Ready (Not Yet Deployed)**

## Topology (100% Separation of Validator Keys from Public Endpoints)
```
                         [ Internet / Testers / Developers ]
                                         │
                        ┌────────────────┴────────────────┐
                        │  Caddy HTTPS Reverse Proxy      │
                        │  (TLS, CSP, HSTS, rate limits,  │
                        │   blocks /unsafe, /debug)       │
                        └───┬──────────┬──────────┬───────┘
          ┌─────────────────┘          │          └─────────────────┐
          ▼                            ▼                            ▼
  [ Web Explorer/Wallet ]   [ Indexer + PostgreSQL 16 ]   [ Testnet Faucet ]
    (static React build)      (non-authoritative cache)     (low-value key +
                                                             Turnstile CAPTCHA)
                                       │
                        ┌──────────────┴──────────────┐
                        │  2× Public Sentry/RPC Nodes │  (P2P 26656 + internal RPC/REST)
                        └──────────────┬──────────────┘
                                       │ Private/Allowlisted P2P
       ┌───────────────────┬───────────┴───────────┬───────────────────┐
       ▼                   ▼                       ▼                   ▼
 [ Validator 1 ]     [ Validator 2 ]         [ Validator 3 ]     [ Validator 4 ]
  Operator A / DC1    Operator B / DC2        Operator C / DC3    Operator D / DC4
  (No public RPC)     (No public RPC)         (No public RPC)     (No public RPC)
```
- **Why 4 independent validators (minimum):** Tolerates 1 offline/malicious validator (`75% > 66.67%` online). Three equal validators halt if 1 goes down (empirically verified on `xpl-local-1`).
- **Observability:** Separate monitoring host running Prometheus (`deploy/monitoring/prometheus.yml` + `alerts.yml`) and Grafana on private VPN/SSH tunnel.
- **No shared signing keys:** Each operator independently generates their own `priv_validator_key.json` (recommended: `tmkms` / HSM) and verifies the published `genesis.json` SHA-256 before joining.
