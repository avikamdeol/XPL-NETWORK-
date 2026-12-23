# Development Log

## 2026-12-22 — Milestone 1 & Start of Milestone 2

### Environment Inspection
- Host: macOS arm64 (`Darwin 27.2.0`), Homebrew `7.0.12`.
- Pre-installed: `node v25.2.1`, `npm 11.6.2`, `git 2.51.2`, `protoc`, `make`, `jq`, `curl`, `python3`.
- Missing: `go` (installed via `brew install go` -> `1.27.5`), `docker`/`docker-compose`, `psql`, `buf`.
- Workspace created cleanly at `/Users/avikamdeol/.gemini/antigravity/scratch/xpl-network` (existing sibling directories untouched).

### Project Rename
- Per user instruction, project identity adapted from draft *AD Network / AD Coin (`ADC`)* to **XPL Network / XPL Coin (`XPL`, `uxpl`, `xpl-local-1`, `xpld`, `xpl` prefix)**.
- Public web search flagged a **ticker conflict**: `XPL` is already used by **Plasma**, an existing Layer-1 blockchain. Recorded in `docs/ADR/0002-project-identity-and-ticker-conflict.md` as a required gate before public release.

### Official Release Compatibility Check
- Queried GitHub Releases API & raw `go.mod` files directly:
  - `cosmos/cosmos-sdk`: `v0.55.2` (2026-12-05), `go 1.26.11`, requires `github.com/cometbft/cometbft v0.40.0` (latest patch `v0.40.1` also released 2026-12-05).
  - `cosmos/cosmos-sdk/simapp` v0.55.2 fetched as reference for exact API signatures (`log/v2`, `store/v2`, `blockexec`, `epochs`, `govkeeper`, `stakingkeeper`, `evidencekeeper`, `slashingkeeper`).
### Build, PebbleDB Fix, and Live Multi-Validator Verification
- Built `bin/xpld` (symlink `bin/xpl`) cleanly on Go `1.27.5` with Cosmos SDK `v0.55.2` + CometBFT `v0.40.0`.
- Caught and root-caused a runtime compatibility bug: legacy `goleveldb` failed `CreateQueryContextWithCheckHeader` with `version does not exist` even on latest committed height (reproduced deterministically in `app/app_test.go`). Switched default `app-db-backend` to pure-Go CockroachDB **`pebbledb`** (`cmd/xpld/cmd/commands.go` and `scripts/init-localnet.sh`), resolving it completely.
- Passed all Go unit tests (`go test -v ./app/... ./cmd/...`).
- Passed 3-validator localnet startup (`val0`, `val1`, `val2`, `peers=2`, `voting_power=500000` each) and `scripts/test-tx-e2e.sh`:
  - `alice` (`xpl13lx64wy3pg26nnywymnaqvr870qa50semqmn20`): `10000000000` -> `9998999000 uxpl`
  - `bob` (`xpl1g68cpe5vaxj3erdrf7ej7cktch73lr2y2hj3lc`): `1000000000` -> `1001000000 uxpl`
  - Total supply: `3011000000000 uxpl` (unchanged; 0% inflation)
  - Tx committed at height 4 (`29A31CD92197DB4ED0324FE7C0A0C21CB26343AAAB1A57C3D54FE22C34963DE9`)
  - Rejected: invalid address, insufficient funds, insufficient fee, bad sequence number.

### Live Web UI (`apps/web` — Dashboard, Wallet, Explorer, Verify Live)
- Built React + TypeScript + Vite + Tailwind CSS v4 app in `apps/web/` backed by live Vite proxies (`/api`, `/rpc0`, `/rpc1`, `/rpc2`) so node RPC stays safely bound to `127.0.0.1` without permissive CORS.
- Upgraded CosmJS from `0.33.1` to **`0.39.0`** after `npm` flagged deprecated `elliptic` security issues; `npm audit` reports **0 vulnerabilities**.
- All coin display/parse math uses integer `BigInt` (`1 XPL = 1,000,000 uxpl`), zero floating-point financial arithmetic.
- Wallet uses standard BIP-39 (`DirectSecp256k1HdWallet`, `xpl` prefix) and Web Crypto (`PBKDF2` SHA-256 210k + `AES-GCM-256`) locally in the browser; pre-sign confirmation uses native `<dialog>`.
- Production build (`tsc -b && vite build`) succeeded cleanly in 3.52s.
- Started Vite dev server at `http://127.0.0.1:5173/`. Automated browser subagent could not attach to Chrome (`EPERM` on `DevToolsActivePort`).

### Master Execution Upgrade (Milestones 1–7)
- Added 6 audit & readiness docs: `IMPLEMENTATION_STATUS.md`, `PRODUCTION_READINESS.md`, `SECURITY_AUDIT_CHECKLIST.md`, `DEPLOYMENT_GUIDE.md`, `TESTNET_OPERATIONS.md`, `KNOWN_LIMITATIONS.md`.
- Added `app/security_test.go` (`TestSecurityTxRejectionMatrix` covering malformed/truncated tx, wrong-key signature, wrong chain-id, wrong account number, wrong sequence, insufficient fee, and post-commit replay; `TestSecuritySupplyAndModuleInvariants`) and `scripts/test-security-e2e.sh` (all passed against live 3-validator chain at height 1025).
- Built `services/indexer/` (PostgreSQL migration `001_init.sql`, transactional parameterized `SQLStore`, gap detection & reconciliation endpoint, hardened HTTP API, unit tests).
- Built `services/faucet/` (testnet-only Go service with mainnet safety guard, `xpl1` regex validation, address/IP cooldown, daily cap, CAPTCHA verification hook, dry-run mode, unit tests).
- Built `packages/xpl-sdk/` (lightweight TypeScript SDK using `BigInt` integer math).
- Built `deploy/` (Dockerfiles for `xpld`, `indexer`, `faucet`, `web`; `docker-compose.localnet.yml`; `docker-compose.testnet.yml`; hardened Caddyfile; Prometheus & alert rules; `.env.testnet.example`; `scripts/gen-testnet-genesis.sh`) and expanded `.github/workflows/ci.yml`.
- Upgraded `apps/web/` into full ecosystem platform (Overview hero + financial transparency panel, Explorer, Wallet with shared unlocked state, Staking, Governance, Developers, Faucet, Network Status + Verify Live, network switcher labeling Testnet honestly as not yet deployed, Xploreon footer).

### Public Testnet Launch Candidate (`v0.1.0-rc.1`) Verification
- Installed `postgresql@16` (`16.16`) via Homebrew to run REAL Phase 1 PostgreSQL + Indexer integration tests:
  - Applied `001_init.sql` cleanly, ingested real blocks/txs (`75 blocks, 3 txs`), restarted indexer (`75 -> 125`, zero duplicates), restarted PostgreSQL 16 (`125 -> 175`, zero lost rows, `missing_heights: []`, `3` validators persisted, zero log errors), verified `/api/v1/reconcile` accurately reports `healthy: false` while catching up.
- Caught and fixed a real live faucet bug (`services/faucet/main.go`): `bytedance/sonic` prints its Go `1.27` fallback warning to stdout, breaking `json.Unmarshal`. Switched to separate `stdout`/`stderr` buffers and slicing from the first `{`. Re-verified live end-to-end against funded `alice` key: `tx_hash=6D25B60F0DBEE7ED6B3F9EE3350E7C89D12915B26353A2439A1D800C9F064FCD`, confirmed on `val1` height `1439`, exact `2000000 uxpl` recipient balance, repeat request returned `HTTP 429`.
- Executed real BFT validator failure & recovery test: killed `val2` at height `1443` (leaving `2/3 = 66.67%` power, NOT `> 2/3`) -> consensus safely halted at `1443` for 11s -> restarted `val2` -> consensus resumed and all 3 validators synced at `1446` (`peers=2`).
- Created Phase 2 Ubuntu 24.04 hardening package (`deploy/infra/*`, `deploy/nginx/xpl.conf`), Phase 3 `docs/VALIDATOR_ONBOARDING.md`, and `scripts/build-release.sh`.
- Generated valid `xpl-testnet-1` genesis skeleton (`SHA-256: 07325c201d4fabdee5b8611da90d50eac0c6761b6e6d3085fc114f4f39c275e5`).

### `v0.1.0-rc.2` Release Hardening
- Added `scripts/verify-checksums.sh`, `scripts/verify-genesis.sh`, `scripts/install-validator.sh`, `scripts/check-deployment.sh`, `scripts/soak-monitor.sh`, `.github/workflows/release.yml`, `docs/BUG_REPORTING.md`, `docs/TESTNET_RISK_DISCLOSURE.md`, `deploy/testnet-genesis/genesis-manifest.json`, and `docs/V0_1_0_RC2_REPORT.md`.
- Raised indexer catch-up batch size to `200` when lagging > 100 blocks.
- Verified `linux/amd64` ELF **byte-for-byte reproducibility** across two independent clean build dirs (`-buildvcs=false -trimpath -ldflags="-s -w -buildid="`: exact match `a96f5c808d0dfc8a64bc54194d108e84fa6dc1ee685a81c5042e22a741d1e4a2`); honestly documented that `darwin/arm64` Mach-O differed.
- Passed clean install + live `v0.1.0-rc.1 → v0.1.0-rc.2` upgrade test against PebbleDB (`#6` -> `#10`, `rec_balance=1234567 uxpl` preserved).
- Verified `check-deployment.sh` live (`PASS=7 FAIL=0 BLOCKED=5`, WebSocket HTTP 101) and `soak-monitor.sh --once` (`#1826`, `51ms` RPC).

### `v0.1.0-beta.1` External Testnet Validation Prep
- Root-caused macOS `darwin/arm64` reproducibility mismatch: it was **`-buildvcs`** (not Mach-O). With `-buildvcs=false -trimpath -ldflags="-s -w -buildid="`, two independent `darwin/arm64` builds matched **byte-for-byte** (`0` differing bytes, `9a721ff8c9f891ca51af4d0f42102b75273b428049cc254248b1d1b5fc09645e`).
- Added `app/fuzz_test.go` and ran real fuzzing: `FuzzTxDecode` (12,149 execs, 0 panics) and `FuzzBech32AddressParsing` (10,501 execs, 0 panics).
- Secret scan across all tracked files passed with zero private keys or mnemonics.
- Added `docs/PUBLIC_TESTER_PROGRAM.md`, `docs/SECURITY_REVIEW_PACKAGE.md`, and tagged clean baseline `v0.1.0-beta.1`.

### 2026-12-23 — Full Readiness Audit & Defect Fixes
- Verified `v0.1.0-beta.1` (`19caa16`) untouched with **exact 3-platform clean-clone SHA-256 matches** (`darwin/arm64`, `linux/amd64`, `linux/arm64`), `version --long` metadata, and `SHA256SUMS` 5/5 `OK`.
- Fixed `gofmt` drift (`app/app.go`, `app/fuzz_test.go`, `services/faucet/main.go`) and added `gofmt` + fuzz + Docker build jobs to `.github/workflows/ci.yml`.
- Fixed **critical Docker bug**: `deploy/Dockerfile.faucet` now bundles `xpld` via multi-stage build + `HEALTHCHECK`.
- Fixed faucet reverse-proxy IP spoofing (`TRUST_PROXY_HEADERS`) and unbounded map growth (`pruneExpiredMapsLocked`) with regression tests.
- Verified live staking delegation (`B009D22E…`, height `#4371`, `1 XPL`) and live governance proposal `#1` (`yes_count: 500001000000 uxpl`).
- Ran `govulncheck`: **0** vulns in `services/indexer` and `services/faucet`; **2** upstream reachable transitive advisories in root `xpld` (`GO-2026-7051`, `GO-2026-5932`).
- Published all 10 readiness reports under `docs/`.
