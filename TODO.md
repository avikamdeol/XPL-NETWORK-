# XPL Network TODO Tracker

Status legend: `[x]` Implemented & Tested · `[~]` Implemented (verification pending) · `[ ]` Planned · `[!]` Blocked / Action Required

## Milestone 1: Research & Environment
- [x] Inspect local macOS workstation tooling (Node, Git, protoc, make, jq, curl, Homebrew)
- [x] Install Go toolchain via Homebrew (`go 1.27.5`)
- [x] Inspect official Cosmos SDK `v0.55.2` & CometBFT `v0.40.x` releases and `simapp` reference
- [x] Verify ticker conflict (`XPL` is used by Plasma — flagged in ADR-0002)
- [x] Initialize `xpl-network` repository structure, `.gitignore`, `SECURITY.md`, ADRs, and architecture docs
- [ ] Install Docker Desktop / Colima + PostgreSQL (needed later for containerized multi-node & M6 Explorer)

## Milestone 2: XPL Core Chain (`xpld`)
- [x] Create `go.mod`, `app/` (`config.go`, `genesis.go`, `upgrades.go`, `export.go`, `app.go`, `params/encoding.go`)
- [x] Create `cmd/xpld/` (`main.go`, `cmd/root.go`, `cmd/commands.go`)
- [x] Verify `go mod tidy`, `make build`, and `make test`
- [x] Run `xpld init`, validate genesis, export genesis, verify `uxpl` denom & disabled inflation

## Milestone 3: Transaction System
- [x] End-to-end tests: native `uxpl` transfer, fee deduction, balance accounting, supply query
- [x] Reject tests (live E2E): invalid address, insufficient funds, bad sequence, insufficient fee, malformed raw tx, unsigned tx
- [x] Unit security matrix (`app/security_test.go`): malformed/truncated tx, wrong-key signature, wrong chain-id, wrong account number, wrong sequence, insufficient fee, post-commit replay, supply & module invariants

## Milestone 4: Multi-Validator Localnet
- [x] Single-node and 3-validator localnet scripts (`init`, `start`, `stop`, `reset`, `status`)
- [x] Verify peer connections, block production, tx propagation, and state sync across 3 validator processes (synced at `#1106`)
- [~] `deploy/docker-compose.localnet.yml` & `deploy/docker-compose.testnet.yml` created (requires Docker installed to execute)

## Milestone 5: XPL Wallet (Web)
- [x] React + TypeScript + Vite + Tailwind app (`apps/web`) with CosmJS `0.39.0` client-side signing, AES-256-GCM/PBKDF2 210k vault, QR receive, pre-sign `<dialog>` confirmation, shared unlocked state across Wallet/Staking/Governance, 0 npm audit vulnerabilities

## Milestone 6: XPL Explorer + Indexer
- [x] Live RPC/REST Explorer UI (`apps/web` — block/tx/address/validator search, live 3-validator sync monitor)
- [~] Go/PostgreSQL indexer (`services/indexer` — migration `001_init.sql`, parameterized `SQLStore`, reconciliation API, unit tests passing; requires PostgreSQL host for live container soak test)

## Milestone 7: Dashboard, Staking, Governance, Developers, Status & Faucet
- [x] Redesigned Overview hero + financial transparency notice + Staking (`x/staking`) + Governance (`x/gov/v1`) + Developers portal + `@xpl-network/sdk` + live Service Health Matrix
- [~] Testnet faucet (`services/faucet` — testnet-only guard, cooldown/IP/daily caps, CAPTCHA hook, unit tests passing; requires dedicated funded testnet key + CAPTCHA secret for public deployment)

## Milestone 8: Testing & Hardening
- [ ] Integration, fuzz, static analysis (`govulncheck`), CI pipeline, recovery drills

## Milestone 9: Public Testnet
- [ ] Independent validator operators, reproducible public genesis, reverse-proxied public RPC

## Milestone 10: Mainnet Readiness Assessment
- [!] Resolve `XPL` ticker/name conflict (ADR-0002)
- [!] Independent security audit
- [!] Legal & regulatory review
