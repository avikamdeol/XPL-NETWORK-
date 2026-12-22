# XPL Network `v0.1.0-beta.1` — External Testnet Validation Report

**Date:** 2026-12-22 · **Tag:** `v0.1.0-beta.1` · **Git Commit:** `19caa16` · **Go Toolchain:** `go version go1.27.5 darwin/arm64`
**Genesis Skeleton SHA-256:** `07325c201d4fabdee5b8611da90d50eac0c6761b6e6d3085fc114f4f39c275e5`

> **Overall Verdict:** **Clean, reproducible, fuzz-tested, and packaged for external deployment — NOT yet publicly live.** No independent external machines have joined yet. Mainnet remains **BLOCKED**.

---

## Phase-by-Phase Status Matrix

### Phase 1 — Release Verification
| Check | Status | Actual Evidence |
| :--- | :---: | :--- |
| Clean Git checkout build (`git clone --branch v0.1.0-beta.1`) | **PASS** | Caught & fixed critical `.gitignore` bug (`xpld` → `/xpld` so `cmd/xpld/` is tracked!); built all 5 binaries cleanly from commit `19caa16` |
| `v0.1.0-beta.1` SHA-256 checksums & manifest | **PASS** | `release/v0.1.0-beta.1/SHA256SUMS` (`OK` on all 5) + `RELEASE_MANIFEST.json` |
| **Linux `amd64`** ELF reproducibility (`-buildvcs=false -trimpath -ldflags="-s -w -buildid="`) | **PASS** | Two clean builds matched identically: `a96f5c808d0dfc8a64bc54194d108e84fa6dc1ee685a81c5042e22a741d1e4a2` |
| **macOS `darwin/arm64`** reproducibility root cause | **PASS** | Root-caused earlier mismatch to missing **`-buildvcs=false`** (not Mach-O!); with `-buildvcs=false`, two independent builds matched with **0 differing bytes** (`9a721ff8c9f891ca51af4d0f42102b75273b428049cc254248b1d1b5fc09645e`) |
| `xpl-testnet-1` genesis hash & invariants | **PASS** | Verified via `scripts/verify-genesis.sh` (`uxpl`, `0%` inflation, 21-day unbonding, zero private keys) |
| Fresh install + `rc.1 → rc.2` live PebbleDB upgrade | **PASS** | `rc.1` stopped `#6` (`1234567 uxpl`) → `rc.2` resumed `#10` (`1234567 uxpl`) |
| Secret scan across repository | **PASS** | `PASS: no private key or mnemonic patterns found` |

### Phase 2 — Ubuntu 24.04 Linux Runtime Validation
| Check | Status | Notes |
| :--- | :---: | :--- |
| Actual Linux AMD64 / ARM64 runtime execution | **BLOCKED** | Cross-compilation succeeded, **not** runtime proof; no Ubuntu 24.04 VM/host on this macOS machine |

### Phase 3 — Container (Docker Compose) Validation
| Check | Status | Notes |
| :--- | :---: | :--- |
| Docker Compose stack execution & volume persistence | **BLOCKED** | Docker / Colima / Podman not installed locally (note: PostgreSQL 16 + indexer + faucet restart/recovery **did PASS** natively on macOS) |

### Phase 4 — Independent Validator Testnet (4 Operators)
| Check | Status | Notes |
| :--- | :---: | :--- |
| Local 3-validator BFT failure & recovery | **PASS** | Stopping `val2` halted 2/3 power at `#1443`; restarting resumed & synced all 3 |
| 4 external independent operators on separate networks | **BLOCKED** | Not recruited/provisioned yet; onboarding package ready at `docs/VALIDATOR_ONBOARDING.md` |

### Phase 5 — Public Infrastructure (RPC / REST / Indexer / Faucet / Web)
| Check | Status | Notes |
| :--- | :---: | :--- |
| Local verification (`check-deployment.sh`) | **PASS (Local)** | `PASS=7 FAIL=0 BLOCKED=5` (WebSocket `HTTP 101`, progression `#1823 → #1824`, REST supply) |
| External cloud deployment (DNS, HTTPS/TLS, rate limits) | **BLOCKED** | No cloud servers, domains, or Turnstile secret configured |

### Phase 6 — Public Tester Program
| Check | Status | Notes |
| :--- | :---: | :--- |
| Program & bug-reporting docs | **PASS (Prepared)** | `docs/PUBLIC_TESTER_PROGRAM.md`, `docs/BUG_REPORTING.md` (zero fabricated tester rows) |
| Real external tester participation | **NOT TESTED** | Pending public testnet deployment |

### Phase 7 — 14-Day Continuous Soak Test
| Check | Status | Notes |
| :--- | :---: | :--- |
| Automated monitor (`scripts/soak-monitor.sh`) | **PASS (Tool Verified)** | Live sample recorded (`#1826`, `51ms` RPC, `22%` disk) |
| 14-day continuous multi-server duration | **NOT TESTED** | Requires deployed public testnet |

### Phase 8 — External Security Review Preparation
| Check | Status | Actual Evidence |
| :--- | :---: | :--- |
| `FuzzTxDecode` (malformed bytes never panic) | **PASS** | **12,149 executions** (2,640/sec), **0 panics** |
| `FuzzBech32AddressParsing` (arbitrary strings never panic) | **PASS** | **10,501 executions** (2,856/sec), **0 panics** |
| Review surface index | **PASS** | `docs/SECURITY_REVIEW_PACKAGE.md` |
| Independent third-party security audit | **BLOCKED** | Mandatory before mainnet / real value |

### Phase 9 — `v0.1.0-beta.1` Release Artifacts (`release/v0.1.0-beta.1/`)
```
244c68f43985ed8bdc9bc0cf6c620e6bf3a2e392036e446d755430ee78b93638  xpl-faucet-v0.1.0-beta.1-linux-amd64
df540876b7162585c6ce78c2153567152121173f92cbfcfa19bf71def5a4211e  xpl-indexer-v0.1.0-beta.1-linux-amd64
9433810758c9a67c36828eb9c7a89f77dfba354b84adbfd92406e7ec63e708b5  xpld-v0.1.0-beta.1-darwin-arm64
45a06173ffa1df6938b9819545a8a67267f83e4d9c8f5132428122c06260459a  xpld-v0.1.0-beta.1-linux-amd64
885049f13b060b2020d845e49ee4103caa4e92c92d106780de77ba9c5f4eda1  xpld-v0.1.0-beta.1-linux-arm64
```

## Remaining Blockers Before Public Availability
1. Push repository & tag `v0.1.0-beta.1` to GitHub to run Ubuntu 24.04 CI + Docker image builds.
2. Provision 4 independent Ubuntu 24.04 validator hosts, 2 sentry/RPC hosts, 1 PostgreSQL/indexer host, and 1 faucet host with DNS/TLS/Turnstile.
3. Execute Docker Compose validation, external endpoint checks (`scripts/check-deployment.sh --domain <DOMAIN> ...`), tester cohort run, and 14-day soak test.
4. Resolve `XPL` ticker conflict (`Plasma`), obtain legal review, and complete an independent security audit before any mainnet consideration.
