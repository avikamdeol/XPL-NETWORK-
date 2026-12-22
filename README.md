# XPL Network (`xpld`)

> **Experimental Software Notice:** XPL Network is an experimental, open-source Layer-1 blockchain engineering project. It is **not** production-ready, has **not** undergone an independent security audit, and is **not** approved for mainnet deployment or real-value financial activity.
>
> **Ticker & Name Conflict Notice:** Originally drafted under the working name *AD Network / AD Coin (`ADC`)* and renamed to **XPL Network / XPL Coin (`XPL`)** per project direction. Public ticker verification on 2026-12-22 identified that **`XPL` is already used by Plasma**, an existing Layer-1 blockchain network listed on major exchanges. **Name, trademark, and ticker conflict verification MUST be completed before any public release or mainnet launch.**

## Project Identity

| Property | Value |
| :--- | :--- |
| Project Name | XPL Network |
| Native Coin | XPL Coin |
| Working Ticker | `XPL` *(conflict check required — see [ADR-0002](docs/ADR/0002-project-identity-and-ticker-conflict.md))* |
| Base Denomination | `uxpl` |
| Display Conversion | `1 XPL = 1,000,000 uxpl` (exponent `6`) |
| Local Chain ID | `xpl-local-1` |
| Node Binary | `xpld` |
| CLI Wrapper / Alias | `xpl` (planned symlink/wrapper to `xpld`) |
| Account Prefix | `xpl` (`xplpub`, `xplvaloper`, `xplvaloperpub`, `xplvalcons`, `xplvalconspub`) |
| Consensus Engine | CometBFT `v0.40.x` |
| Application Framework | Cosmos SDK `v0.55.2` (Release Family 2026.1) |

## Architecture Overview

XPL Network is an independent, modular Layer-1 application-specific blockchain built in Go using the maintained **Cosmos SDK** and **CometBFT** BFT consensus engine—no custom consensus algorithm, no custom cryptography, no ERC-20 wrapper.

```
┌───────────────────────────────────────────────┐
│               Client / Ecosystem              │
│   xpld CLI  |  RPC / REST / gRPC  |  (Wallet) │
└───────────────────────┬───────────────────────┘
                        │ ABCI 2.0
┌───────────────────────▼───────────────────────┐
│                XPLApp (xpld)                  │
│  auth · bank · staking · distr · slashing     │
│  mint (0% default) · gov · upgrade · evidence │
│  authz · feegrant · consensus · vesting       │
│  epochs · genutil                             │
└───────────────────────┬───────────────────────┘
                        │
┌───────────────────────▼───────────────────────┐
│             CometBFT v0.40.x (BFT)            │
│    P2P · Mempool · Consensus · Block Store    │
└───────────────────────────────────────────────┘
```

## Milestone Status

| Milestone | Status | Notes |
| :--- | :--- | :--- |
| M1: Research & Environment | In Progress / Completed | Live SDK/CometBFT compatibility verified; repo & ADRs created |
| M2: XPL Core Chain (`xpld`) | In Progress | `app/` and `cmd/xpld/` using Cosmos SDK `v0.55.2` |
| M3: Transaction System | Planned / Pending verification | Native `uxpl` send, fees, invalid tx rejection tests |
| M4: Multi-Validator Localnet | Planned / Pending verification | 3-validator localnet scripts (single host ≠ decentralized) |
| M5: XPL Wallet (Web) | Planned | React + TypeScript + Vite (client-side signing only) |
| M6: XPL Explorer + Indexer | Planned | Go indexer + PostgreSQL + React UI |
| M7: Dashboard & Testnet Faucet | Planned | Live RPC-backed metrics & rate-limited testnet faucet |
| M8: Testing & Hardening | Planned | Integration, fuzz, static analysis, recovery tests |
| M9: Public Testnet | Planned | Requires independent operators & infrastructure |
| M10: Mainnet Readiness | Planned | Blocked pending audit, legal, ticker & governance reviews |

See [TODO.md](TODO.md) and [DEVELOPMENT_LOG.md](DEVELOPMENT_LOG.md) for granular tracking.

## Documentation

- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [DEPENDENCY_COMPATIBILITY.md](docs/DEPENDENCY_COMPATIBILITY.md)
- [CONSENSUS.md](docs/CONSENSUS.md)
- [TOKENOMICS.md](docs/TOKENOMICS.md)
- [THREAT_MODEL.md](docs/THREAT_MODEL.md)
- [SECURITY.md](SECURITY.md)
- Architecture Decision Records: [docs/ADR/](docs/ADR/)

## Quick Start (after build)

```bash
# Build xpld binary
make build

# Run unit tests
make test

# Initialize a single-node localnet (disposable test keys in keyring-test)
./scripts/init-localnet.sh single

# Start the node
./scripts/start-localnet.sh single
```

> **Security Warning:** Never use `--keyring-backend test`, localnet mnemonics, or unencrypted validator keys with real value or on public networks. Never expose unrestricted admin RPC endpoints to the public internet.
