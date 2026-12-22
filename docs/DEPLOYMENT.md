# Deployment Guide (`docs/DEPLOYMENT.md`)

> **Status:** Local bare-process deployment implemented (`scripts/`). Docker Compose & production deployment manifests are **planned** (Docker is not yet installed on the current workstation).

## Localnet Deployment

See [NODE_SETUP.md](NODE_SETUP.md) for single-node and 3-validator localnet workflows.

## Planned Production / Public Testnet Architecture

- **Validators:** Private subnet with sentry nodes only; external HSM/TMKMS signer; no public RPC.
- **Seed & Sentry Nodes:** Public P2P (`26656`), DDoS protection, automated restart via systemd/container orchestration.
- **Public API Nodes:** Dedicated full nodes behind NGINX/Envoy/Cloudflare TLS termination, rate limits, method allowlists, and disabled `pprof`/`unsafe`.
- **Explorer & Indexer (M6):** Isolated Go indexer reading committed blocks from private/allowlisted RPC into PostgreSQL (non-authoritative cache, fully replayable).
- **Snapshots & Recovery:** Periodic verified snapshots, off-host backups, and tested node-restore drills.
