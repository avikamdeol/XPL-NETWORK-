# Testnet Guide (`docs/TESTNET_GUIDE.md`)

> **Status:** Planned (Milestone 9). No public testnet is live yet. All testnet tokens will have **no guaranteed monetary value**.

## Pre-Launch Checklist for Public Testnet

1. Freeze release tag of `xpld` and publish SHA-256 binary checksums.
2. Assign a dedicated testnet `chain-id` (distinct from `xpl-local-1`).
3. Keep `mint.params.inflation_max = 0` unless running a documented inflation experiment.
4. Onboard multiple **independent** validator operators on separate cloud/bare-metal infrastructure.
5. Publish a reproducible `genesis.json` and its verified SHA-256 hash.
6. Run public RPC/REST/gRPC behind TLS reverse proxies with strict rate limits and disabled `unsafe`/`pprof`.
7. Deploy the rate-limited testnet faucet using a dedicated low-privilege hot key funded only with valueless testnet `uxpl`.
8. Stand up public bug reporting (`SECURITY.md`) and monitoring alerts.
