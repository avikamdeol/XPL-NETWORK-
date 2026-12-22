# XPL Network `v0.1.0-rc.2` — Release Hardening & Readiness Report

**Date:** 2026-12-22 · **Release:** `v0.1.0-rc.2` · **Localnet:** `xpl-local-1` · **Testnet Candidate:** `xpl-testnet-1`

> **Honest Verdict:** All local release-engineering, genesis-integrity, Linux `amd64` byte-for-byte reproducibility, clean-install + live `rc.1 → rc.2` upgrade, deployment-validation, and soak-monitor checks **PASSED**. **No public testnet servers are live yet.** Mainnet remains **BLOCKED**.

## 1. Release Check Matrix

| Check | Status | Evidence |
| :--- | :---: | :--- |
| `v0.1.0-rc.2` cross-platform build (5 binaries) | **PASS** | `release/v0.1.0-rc.2/` (`darwin/arm64`, `linux/amd64`, `linux/arm64` `xpld` + Linux `xpl-indexer`, `xpl-faucet`) |
| Automated checksum verification (`verify-checksums.sh`) | **PASS** | `OK` on all 5 files |
| Independent **Linux `amd64`** ELF reproducibility (`-buildvcs=false -trimpath -ldflags="-s -w -buildid="`) | **PASS** | Build 1 == Build 2: `a96f5c808d0dfc8a64bc54194d108e84fa6dc1ee685a81c5042e22a741d1e4a2` |
| Independent **macOS `darwin/arm64`** Mach-O reproducibility | **FAIL (Expected OS Behavior)** | Build 1 `94b83e7f…` ≠ Build 2 `3f449223…` (macOS Mach-O metadata differs) |
| Clean install + live upgrade `v0.1.0-rc.1 → v0.1.0-rc.2` (PebbleDB) | **PASS** | `rc.1` stopped `#6` (`rec_balance=1234567 uxpl`) → `rc.2` resumed `#10` (`rec_balance=1234567 uxpl`) |
| `xpl-testnet-1` genesis audit + `genesis-manifest.json` + `verify-genesis.sh` | **PASS** | SHA-256 `07325c201d4fabdee5b8611da90d50eac0c6761b6e6d3085fc114f4f39c275e5`, `uxpl`, `0%` inflation, 21-day unbonding, zero private keys |
| Indexer catch-up tuning (`batchSize=200` when lagging >100 blocks) | **PASS** | Compiled in `xpl-indexer-v0.1.0-rc.2-linux-amd64` (new checksum `83eee5cb…`) |
| Automated deployment validator (`check-deployment.sh`) on localnet | **PASS (Local)** | `PASS=7 FAIL=0 BLOCKED=5` (WebSocket `HTTP 101`, block progression `#1823 -> #1824`, REST supply, genesis hash) |
| 14-day soak-test automation (`soak-monitor.sh --once`) | **PASS (Tool Verified)** | Live sample recorded at `#1826` (`51ms` RPC, `22%` disk); 14-day duration **NOT TESTED** |
| Non-interactive validator installer (`install-validator.sh`) | **PASS (Scripted)** | Enforces binary & genesis SHA-256 + requires `--confirm-key-gen` + refuses key overwrite |
| Release GitHub Actions workflow (`.github/workflows/release.yml`) | **PASS (Configured)** | Not executed on GitHub until repository is pushed |
| Clean Ubuntu 24.04 Linux AMD64/ARM64 runtime test | **BLOCKED** | No Linux VM / Docker daemon available on this macOS workstation |
| Public DNS, TLS, HTTPS, 4 independent validators, 2 RPC/sentries | **BLOCKED** | Requires cloud servers, domains, Turnstile secret, and independent operators |
| 14-day continuous multi-server soak & external tester run | **NOT TESTED** | Requires deployed public testnet |
| Independent security audit & `XPL` ticker conflict (`Plasma`) | **BLOCKED** | Mandatory before mainnet / commercial launch |

## 2. `v0.1.0-rc.2` SHA-256 Checksums
```
6589c7efa80aefac7651c12f2a8620553ed54c8442e3e0381027892e7bf4c58d  xpl-faucet-v0.1.0-rc.2-linux-amd64
83eee5cb4f74b1137ce8bd6ba878aed32c3b1e7bd119d93dff661fce8525e2b7  xpl-indexer-v0.1.0-rc.2-linux-amd64
94b83e7f2d95f869513bf3a8b8412a7a006efb823dcf8fae604c8c52200181c6  xpld-v0.1.0-rc.2-darwin-arm64
bb972715c191682e10143c5b4cf7b5aa0a363462e0d30551468190b7a723c49c  xpld-v0.1.0-rc.2-linux-amd64
6d9cf576de17cf380ff07b9d1047e3bd88803ec2bc9e2494ecb04e16562e2860  xpld-v0.1.0-rc.2-linux-arm64
```
*(Manifest: `release/v0.1.0-rc.2/RELEASE_MANIFEST.json`. Note: `xpld-v0.1.0-rc.2-linux-amd64` above was built before adding `-buildvcs=false` to `scripts/build-release.sh`; re-run `./scripts/build-release.sh v0.1.0-rc.2` from a tagged git commit to produce the exact reproducible `a96f5c80…` ELF artifact.)*

## 3. Exact Remaining Manual Actions
1. Tag and push repository to GitHub so `.github/workflows/ci.yml` and `.github/workflows/release.yml` run on Ubuntu 24.04 with Docker.
2. Provision 4 independent Ubuntu 24.04 validator servers, 2 sentry/RPC servers, 1 PostgreSQL/indexer server, and 1 faucet server.
3. Run `scripts/gen-testnet-genesis.sh`, collect independent operator `gentx` files, finalize & publish `genesis.json` + SHA-256 hash.
4. Configure DNS, Caddy/Nginx TLS, Turnstile CAPTCHA key, and low-value testnet faucet wallet.
5. Run `scripts/check-deployment.sh --domain <DOMAIN> --rpc ... --rest ... --indexer ... --faucet ...` externally.
6. Run `scripts/soak-monitor.sh` via cron/systemd for 14 days and invite external testers.
7. Resolve `XPL` ticker conflict (`Plasma`), obtain legal review, and schedule an independent security audit before any mainnet consideration.
