# Docker Deployment Report (`docs/DOCKER_DEPLOYMENT_REPORT.md`)

**Date:** 2026-12-23

| Check | Status | Evidence / Fixes Made |
| :--- | :---: | :--- |
| Docker / Colima / Podman availability locally | **BLOCKED** | Not installed on this macOS workstation |
| `deploy/Dockerfile.faucet` binary bug | **PASS (Fixed)** | **Critical defect caught:** `Dockerfile.faucet` did not bundle `xpld` even though `services/faucet` invokes `xpld` via `exec.CommandContext`. Rebuilt as multi-stage image copying `/usr/local/bin/xpld` + adding `HEALTHCHECK` |
| `deploy/Dockerfile.xpld` reproducible flags & healthcheck | **PASS (Fixed)** | Added `-buildvcs=false -mod=readonly -ldflags="-s -w -buildid="` and `HEALTHCHECK` |
| `deploy/docker-compose.testnet.yml` dependencies & monitoring | **PASS (Fixed)** | Added healthchecks to `rpc-node`, `postgres`, `indexer`, `faucet`; wired `service_healthy` dependencies; added `TRUST_PROXY_HEADERS: "true"` on faucet; added `faucet_home` volume and `monitoring` profile (`prometheus`, `grafana`) |
| Live container startup, volume persistence & Caddy TLS | **BLOCKED** | Cannot execute containers without a Docker host and public domain |
| Native non-Docker PostgreSQL 16 + Indexer + Faucet verification | **PASS** | Previously verified live against real `postgresql@16` (`16.16`) and running 3-validator chain (zero duplicates, zero missing heights, restart recovery verified) |
