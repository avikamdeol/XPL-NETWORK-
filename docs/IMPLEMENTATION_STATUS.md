# Implementation Status (`docs/IMPLEMENTATION_STATUS.md`)

**Audit Date:** 2026-12-22 · **Live Localnet Height Verified:** `#979` (`xpl-local-1`, 3 synced validators)

Status legend: **Implemented & Verified** · **Implemented (Needs Runtime Verification)** · **In Progress** · **Planned / Blocked**

## 1. Core Layer-1 Blockchain (`app/`, `cmd/xpld/`)
| Component | Status | Evidence / Notes |
| :--- | :--- | :--- |
| Go `1.27.5` + Cosmos SDK `v0.55.2` + CometBFT `v0.40.0` | Implemented & Verified | Verified against GitHub Releases API & `go.mod` |
| Pure-Go CockroachDB `pebbledb` backend | Implemented & Verified | Fixed legacy `goleveldb` `version does not exist` bug (`app/app_test.go`) |
| `xpld` daemon & `xpl` CLI symlink | Implemented & Verified | `bin/xpld`, `bin/xpl`, `TestInitCmd`, `TestHomeFlagRegistration` |
| Native `uxpl` / `XPL` denom (`1 XPL = 1,000,000 uxpl`) | Implemented & Verified | `app/config.go`, `app/genesis.go`, live REST `denoms_metadata` |
| Bech32 prefix `xpl` (`xplvaloper`, `xplvalcons`) | Implemented & Verified | `TestChainConfigAndDenoms`, live accounts & validators |
| `x/mint` inflation disabled (`0%`) & sole minter | Implemented & Verified | `TestMintPermissionRestrictedAndBlockedAddresses`, live `/inflation` |
| `x/staking` & `x/distribution` modules | Implemented & Verified | 3 bonded validators live (`500,000 XPL` each, 10% commission) |
| `x/gov` (`v1`) & `x/upgrade` modules | Implemented & Verified | Mounted in `app/app.go`; default deposits in `uxpl` |
| `x/slashing`, `x/evidence`, `x/authz`, `x/feegrant`, `x/vesting`, `x/epochs` | Implemented & Verified | Mounted in `app/app.go` |
| Unit tests: invalid sig, malformed tx, replay, wrong account seq/num, supply invariant | In Progress | Adding `app/security_test.go` + `scripts/test-security-e2e.sh` |
| Independent security audit | Blocked | Required external third-party audit before mainnet |

## 2. Backend Services & Tooling
| Component | Status | Notes |
| :--- | :--- | :--- |
| Localnet scripts (`init`, `start`, `stop`, `reset`, `status`, `test-tx-e2e`) | Implemented & Verified | 3-validator loopback network synced at `#979` |
| Go/PostgreSQL Explorer Indexer (`services/indexer/`) | In Progress | PostgreSQL not installed locally; code + unit tests + migrations built |
| Testnet Faucet (`services/faucet/`) | In Progress | Safe testnet-only Go service with cooldown/IP limits + unit tests |
| XPL TypeScript SDK (`packages/xpl-sdk/`) | In Progress | Reusable SDK for balances, blocks, txs, validators, gov, signing |
| Dockerfiles, Docker Compose, Caddy/Nginx, Prometheus/Grafana | In Progress | Configs created; Docker daemon not installed on current Mac |

## 3. Web Frontend (`apps/web/`)
| Component | Status | Notes |
| :--- | :--- | :--- |
| React + TypeScript + Vite + Tailwind v4 + CosmJS `0.39.0` | Implemented & Verified | `0` npm audit vulnerabilities; `tsc -b && vite build` clean |
| Overview / Home + 3-node sync monitor | Implemented & Upgrading | Expanding with hero, transparency panel, and network selector |
| Explorer (Blocks, Txs, Addresses, Validators) | Implemented & Upgrading | Adding universal validator search + pagination + richer detail |
| Client-side Encrypted Wallet (BIP-39, PBKDF2 + AES-GCM) | Implemented & Upgrading | Adding tx simulation/preflight, total debit preview, logout/reset |
| Staking UI (`x/staking` + `x/distribution`) | In Progress | Connected to live chain (no fake APY) |
| Governance UI (`x/gov/v1`) | In Progress | Connected to live chain (no simulated votes) |
| Developers Portal | In Progress | Real Go / TS / JS / cURL examples + SDK docs |
| Faucet UI | In Progress | Wired to real faucet backend (explicit offline state when absent) |
| Network Status Page | In Progress | Real live health checks (never green when unchecked/offline) |

## 4. Infrastructure & Public Release Blockers
| Blocker | Reason |
| :--- | :--- |
| Docker / PostgreSQL not installed locally | Cannot run containerized Compose stack or live Postgres integration test on this Mac |
| Cloud hosting, DNS, TLS domains unavailable | Cannot deploy publicly accessible testnet endpoints from this workstation |
| Independent validator operators | Real decentralization requires separate operators on separate infrastructure |
| `XPL` ticker/name conflict | Existing Layer-1 **Plasma** already uses `XPL` (`docs/ADR/0002-project-identity-and-ticker-conflict.md`) |
| Legal, regulatory & security audit | Mandatory before commercial release or mainnet |
