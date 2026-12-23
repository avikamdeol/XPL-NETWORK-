# Security Hardening Report (`docs/SECURITY_HARDENING_REPORT.md`)

**Date:** 2026-12-23

> **Important:** Internal tests, fuzzing, and `govulncheck` are **not** an independent third-party security audit.

## Defects Found & Fixed During This Audit
1. **Unanchored `xpld` in `.gitignore` (previously fixed in `19caa16`):** Had omitted `cmd/xpld/` from Git; fixed as `/xpld` and `/xpl`.
2. **Faucet reverse-proxy IP spoofing / shared-IP rate-limit bug (`services/faucet/main.go`):** Added opt-in `TRUST_PROXY_HEADERS` (default `false`); only reads first validated IP from `X-Forwarded-For` when explicitly behind Caddy/Nginx, falling back safely to `RemoteAddr` on malformed headers.
3. **Faucet unbounded in-memory map growth (`services/faucet/main.go`):** Added `pruneExpiredMapsLocked` (triggers when `addrLast` or `ipLast` > 1000 entries) to prevent memory exhaustion DoS over long soak periods.
4. **Faucet Docker image missing `xpld` (`deploy/Dockerfile.faucet`):** Fixed via multi-stage build bundling `xpld` + `HEALTHCHECK`.
5. **Go formatting drift:** Ran `gofmt -w` on `app/app.go`, `app/fuzz_test.go`, `services/faucet/main.go`, and added `gofmt` gate to `.github/workflows/ci.yml`.
6. **Regression tests added:** `TestTrustProxyHeadersAndSpoofProtection` and `TestPruneExpiredMapsPreventsUnboundedGrowth` in `services/faucet/main_test.go`.

## Review Matrix
| Domain | Status | Evidence |
| :--- | :---: | :--- |
| Consensus / Replay / Bad sig / Malformed tx / Supply invariants | **PASS** | `app/security_test.go`, `scripts/test-security-e2e.sh`, live BFT halt/recovery test (`#1443 → #1446`) |
| Fuzzing (`TxDecoder` & Bech32 parsers) | **PASS** | `FuzzTxDecode` (12,149 execs, 0 panics), `FuzzBech32AddressParsing` (10,501 execs, 0 panics) |
| Wallet cryptography (CosmJS `0.39.0`, PBKDF2 210k + AES-256-GCM) | **PASS (Local)** | `npm audit`: `0` vulnerabilities |
| Indexer SQL injection & headers | **PASS** | Strictly parameterized `$1..$N` queries, `nosniff`, `DENY`, `no-referrer`, CORS allowlist |
| Secret exposure scan | **PASS** | Zero private keys or mnemonics found in tracked files |
| `govulncheck` (root `xpld`) | **WARN (Upstream)** | **`GO-2026-7051` FIXED** by upgrading `golang.org/x/net` `v0.62.0 → v0.64.0` (and `golang.org/x/crypto` `v0.59.0 → v0.60.0`). **1 reachable transitive advisory remains:** `GO-2026-5932` (`golang.org/x/crypto/openpgp@v0.1.0-deprecated` via Cosmos SDK key armor, `Fixed in: N/A` upstream), plus 4 imported / 3 required uncalled advisories. CI logs full output and hard-fails on any new reachable advisory. |
| `govulncheck` (`services/indexer` & `services/faucet`) | **PASS** | **0 vulnerabilities** in both services |
| Independent third-party security audit | **BLOCKED** | Mandatory before mainnet / real value |
