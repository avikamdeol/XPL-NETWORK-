# XPL Network — Public Testnet Readiness Report (`v0.1.0-rc.1`)

**Report Date:** 2026-12-22 · **Chain ID (Local):** `xpl-local-1` · **Candidate Testnet Chain ID:** `xpl-testnet-1`
**Genesis Skeleton SHA-256:** `07325c201d4fabdee5b8611da90d50eac0c6761b6e6d3085fc114f4f39c275e5`

> **Overall Verdict:** **NOT YET PUBLICLY LIVE — READY FOR EXTERNAL INFRASTRUCTURE PROVISIONING.**
> All locally testable core chain, security, live BFT recovery, PostgreSQL 16 indexer, live faucet, frontend, and reproducible release-candidate binary checks **PASSED**. Remaining blockers require Docker, cloud Ubuntu LTS servers, DNS/TLS, independent validator operators, a 14-day soak test, external testers, and ticker/legal/audit reviews. **Mainnet remains strictly BLOCKED.**

---

## Status Matrix

### Phase 1 — Container & Live Service Integration
| Check | Status | Actual Evidence |
| :--- | :---: | :--- |
| PostgreSQL 16 schema migrations (`001_init.sql`) | **PASS** | Installed `postgresql@16` (`16.16`), created `xpl_explorer`, applied cleanly |
| Indexer ingestion from real committed blocks | **PASS** | Ingested `75` real blocks & `3` real txs on first cycle from `val0` (`xpl-local-1`) |
| Indexer restart resume (zero duplicates) | **PASS** | Stopped & restarted `xpl-indexer`; resumed `75 -> 125`, `total_indexed_blocks: 125`, `missing_heights: []` |
| PostgreSQL restart data integrity | **PASS** | Restarted PG 16; continued cleanly `125 -> 175`, `3` validators persisted, zero log errors |
| Reconciliation endpoint (`/api/v1/reconcile`) | **PASS** | Accurately reported `sync_lag: 1278`, `missing_heights: []`, `healthy: false` while catching up |
| Live Faucet against real funded account | **PASS** | Caught & fixed stdout `sonic/ast` warning parsing bug in `services/faucet/main.go`; verified `tx_hash=6D25B60F0DBEE7ED6B3F9EE3350E7C89D12915B26353A2439A1D800C9F064FCD` committed on `val1` height `1439`, balance `2000000 uxpl` |
| Faucet cooldown rate limit (`HTTP 429`) | **PASS** | Immediate repeat request returned `HTTP 429` |
| Full Docker Compose localnet container startup | **BLOCKED** | Docker / Colima / Podman not installed on this macOS workstation (`docker not found`) |

### Phase 2 — Infrastructure Readiness
| Check | Status | Evidence / Notes |
| :--- | :---: | :--- |
| Ubuntu 24.04 LTS validator & sentry setup script | **PASS (Prepared)** | `deploy/infra/setup-ubuntu-node.sh` (UFW, SSH hardening, fail2ban, unattended-upgrades) |
| systemd service unit & logrotate config | **PASS (Prepared)** | `deploy/infra/xpld.service`, `deploy/infra/logrotate-xpl` |
| PostgreSQL daily backup script | **PASS (Prepared)** | `deploy/infra/backup-postgres.sh` (14-day retention, `chmod 600`) |
| Hardened HTTPS reverse proxies (Caddy & Nginx) | **PASS (Prepared)** | `deploy/caddy/Caddyfile`, `deploy/nginx/xpl.conf` (TLS, HSTS, CSP, rate/conn limits, blocked `/unsafe*`, `/debug*`) |
| Prometheus + Alert rules | **PASS (Prepared)** | `deploy/monitoring/prometheus.yml`, `alerts.yml` |
| Live cloud servers (4 validators, 2 RPC, 1 DB/indexer, 1 faucet) | **BLOCKED** | Requires cloud hosting accounts, budgets, and separate operator machines |
| Live DNS & TLS renewal verification | **BLOCKED** | Requires public domain names & servers |

### Phase 3 — Independent Validators & Fault Tolerance
| Check | Status | Actual Evidence |
| :--- | :---: | :--- |
| Validator onboarding package | **PASS** | `docs/VALIDATOR_ONBOARDING.md` (hardware, checksums, genesis verify, key isolation, upgrades, recovery) |
| Real BFT validator failure & recovery | **PASS** | Stopped `val2` at `#1443` (leaving `2/3 = 66.67%` power) → safely halted at `#1443`; restarted `val2` → resumed & re-synced all 3 at `#1446` (`peers=2`) |
| External independent validator operators on separate networks | **BLOCKED** | No external operators recruited/provisioned yet |

### Phase 4 — Public API
| Check | Status | Actual Evidence |
| :--- | :---: | :--- |
| Local RPC / REST / Explorer / Indexer / Faucet verified | **PASS (Local)** | Verified on `127.0.0.1` (`26657/26667/26677`, `1317`, `8080`, `18081`, `5173`) |
| External internet verification of public endpoints | **BLOCKED** | Not publicly hosted yet |

### Phase 5 — Real-World Independent Tester Run
| Check | Status | Notes |
| :--- | :---: | :--- |
| External tester walkthrough (wallet, send, delegate, vote, SDK) | **NOT TESTED** | Pending public testnet deployment & external tester cohort |

### Phase 6 — 14-Day Continuous Reliability Soak
| Check | Status | Notes |
| :--- | :---: | :--- |
| 14-day continuous multi-server testnet uptime & metrics | **NOT TESTED** | Cannot run 14-day soak in a single local session |

### Phase 7 — Launch Candidate Packaging (`v0.1.0-rc.1`)
| Check | Status | Actual Evidence |
| :--- | :---: | :--- |
| Testnet genesis skeleton (`xpl-testnet-1`) | **PASS** | Validated by `xpld genesis validate`; SHA-256 `07325c201d4fabdee5b8611da90d50eac0c6761b6e6d3085fc114f4f39c275e5` (temp keys removed from `deploy/testnet-genesis/`) |
| Cross-platform versioned binaries + `SHA256SUMS` | **PASS** | Built & verified in `release/v0.1.0-rc.1/`: `darwin/arm64`, `linux/amd64`, `linux/arm64` `xpld`, plus Linux `xpl-indexer` & `xpl-faucet` |
| Web frontend build & `npm audit` | **PASS** | `tsc --noEmit`, `vite build` clean, `0` vulnerabilities |
| Security unit matrix & live E2E checks | **PASS** | `TestSecurityTxRejectionMatrix`, `TestSecuritySupplyAndModuleInvariants`, `scripts/test-security-e2e.sh` |
| Independent security audit | **BLOCKED** | Mandatory before mainnet / real value |
| Legal / `XPL` ticker conflict resolution (`Plasma`) | **BLOCKED** | See `docs/ADR/0002-project-identity-and-ticker-conflict.md` |

## Release Candidate `v0.1.0-rc.1` Binary Checksums
```
6589c7efa80aefac7651c12f2a8620553ed54c8442e3e0381027892e7bf4c58d  xpl-faucet-v0.1.0-rc.1-linux-amd64
41c0ad8077da17e5a3f739799bf389f666126ed6a444f50cf15d267419b3fe14  xpl-indexer-v0.1.0-rc.1-linux-amd64
fb7929fb1c2afacc4e37789bb98da94b99fa36a4af0243ac8b281e69ea61b814  xpld-v0.1.0-rc.1-darwin-arm64
e0b351d826d67e35914f19cd6ed208ed9aa44e6f4abffe3580fd5253958fb81b  xpld-v0.1.0-rc.1-linux-amd64
49e5e411a15ea46daf1accc5a4fc8b84398b3904bdb63b0b8bb274fa8f1da4ff  xpld-v0.1.0-rc.1-linux-arm64
```

## Exact Unresolved Launch Blockers
1. **Docker host verification:** Run `docker compose -f deploy/docker-compose.localnet.yml up --build` on a Docker-enabled host to validate container networking end-to-end.
2. **Indexer catch-up tuning (minor optimization):** Current loop indexes up to 25 blocks per 1.5s tick (~17 blocks/s); consider raising catch-up batch size to 100–250 blocks when `sync_lag > 100`.
3. **Cloud provisioning + DNS/TLS + Turnstile CAPTCHA:** Provision 4 independent Ubuntu 24.04 validator servers, 2 sentry/RPC servers, 1 PostgreSQL/indexer server, and 1 restricted faucet server.
4. **External testers & 14-day soak:** Collect real tester feedback across wallet/send/delegate/vote/SDK flows and track continuous uptime for 14 days.
5. **Pre-mainnet mandatory gates:** Resolve `XPL` ticker collision with Plasma, complete independent third-party security audit, and obtain legal/regulatory approval.
