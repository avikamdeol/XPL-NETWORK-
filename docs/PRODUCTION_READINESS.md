# Production & Testnet Readiness Assessment (`docs/PRODUCTION_READINESS.md`)

**Assessment Date:** 2026-12-22 · **Current Stage:** Local Multi-Validator Experimental Prototype

> **Verdict:**
> - **Localnet (`xpl-local-1`):** **READY** for local engineering and experimentation.
> - **Public Testnet:** **PREPARED (NOT YET LIVE)** — requires cloud servers, Docker/PostgreSQL host, DNS/TLS, and ≥ 3–4 independent validator operators.
> - **Mainnet:** **BLOCKED** — must NOT launch without ticker/brand resolution, independent security audits, legal review (including Indian regulatory review), HSM validator signing, and formal governance/incident drills.

## Readiness Matrix

| Domain | Localnet | Public Testnet | Mainnet | Blocking Items |
| :--- | :---: | :---: | :---: | :--- |
| Core Consensus & State (`xpld`) | Pass | Ready w/ Config | Blocked | External audit, upgrade drill |
| Supply & Mint Controls | Pass | Pass | Pending Review | Economic & legal review of final supply |
| Transaction Security & Replay | Verified (expanding) | Pending E2E | Blocked | Fuzz testing + external audit |
| Web Wallet Security | Pass (local) | Needs CSP/HTTPS | Blocked | Independent wallet/frontend audit |
| PostgreSQL Indexer | Code Built | Needs Postgres Host | Blocked | Live Postgres soak & replay test |
| Public RPC / Reverse Proxy | Loopback Only | Configs Ready | Blocked | DDoS/WAF, sentry nodes, separate hosts |
| Testnet Faucet | Code Built | Needs CAPTCHA + Key | N/A | Dedicated low-value faucet key + CAPTCHA |
| Monitoring & Alerting | RPC Poll UI | Configs Ready | Blocked | PagerDuty/Slack alert routing, SLOs |
| Brand / Ticker (`XPL`) | Working | Provisional Warning | **BLOCKED** | Conflict with **Plasma (`XPL`)** |
| Legal & Regulatory | Experimental | Experimental | **BLOCKED** | Qualified counsel review |

## Minimum Recommended Hosting (Public Testnet)

| Role | Count | Spec per Node | Estimated Notes |
| :--- | :---: | :--- | :--- |
| Independent Validator | 4 | 4 vCPU, 8–16 GB RAM, 200 GB NVMe SSD | Separate operators, separate providers; NO public RPC |
| Public Sentry / RPC / REST Node | 2 | 4–8 vCPU, 16 GB RAM, 300 GB NVMe SSD | Behind Caddy/Nginx TLS + rate limiting |
| Indexer + PostgreSQL + API | 1 | 4 vCPU, 8–16 GB RAM, 200 GB SSD | PostgreSQL 16+, automated daily backups |
| Web Frontend / Docs | CDN | Static build (`apps/web/dist`) | Cloudflare Pages / Netlify / Nginx TLS |
| Testnet Faucet | 1 | 1–2 vCPU, 2 GB RAM | Restricted hot wallet, Turnstile/hCaptcha, strict limits |
| Monitoring (Prometheus/Grafana) | 1 | 2 vCPU, 4 GB RAM, 50 GB SSD | Private admin access only |
