# XPL Network Technical Whitepaper (Draft v0.1)

> **Status:** Experimental engineering draft — **not** a financial prospectus, investment offer, or production specification.
> **Ticker Notice:** `XPL` is currently used by the existing Plasma Layer-1 network. Name/ticker verification is required prior to public release (see [ADR-0002](ADR/0002-project-identity-and-ticker-conflict.md)).

## 1. Purpose
XPL Network is an independent, modular Layer-1 blockchain project designed as a transparent engineering platform for native digital asset transfers (`uxpl` / `XPL`), Proof-of-Stake validator participation, on-chain governance, and future developer ecosystem tooling.

## 2. Technical Architecture
Rather than inventing an unaudited consensus algorithm or wrapping an ERC-20 token, XPL Network is built on **Cosmos SDK `v0.55.2`** and **CometBFT `v0.40.x`**. All state transitions execute deterministically inside `XPLApp` (`app/app.go`) over ABCI 2.0 using integer arithmetic and Merkleized IAVL storage (`store/v2`).

## 3. Consensus
CometBFT BFT consensus provides instant finality under the standard assumption of strictly less than one-third Byzantine voting power ($f < n/3$). Equivocation and extended downtime are penalized via `x/evidence` and `x/slashing`.

## 4. Native Asset & Monetary Controls
- Base unit: `uxpl` (integer only; zero floating-point math).
- Display conversion: `1 XPL = 1,000,000 uxpl`.
- Minting permission: exclusively `x/mint` module account; **no arbitrary public minting**.
- Initial inflation: **0%** in default localnet/testnet genesis.
- Fee flow: transaction fees enter `fee_collector` and are allocated via `x/distribution` (community tax, validator commission, delegator share). No fixed returns are promised.

## 5. Governance & Upgrades
Protocol parameter changes and height-based coordinated upgrades are gated behind `x/gov` authority and `x/upgrade`.

## 6. Security Assumptions & Limitations
- Current status is **experimental and pre-audit**.
- No throughput, TPS, or latency claims are made prior to reproducible benchmarking on distributed hardware.
- Multi-validator localnets on a single host test software correctness only—not real decentralization.

## 7. Implemented vs. Planned
- **Implemented:** `xpld` core app (`app/`, `cmd/xpld/`), XPL-native genesis (`uxpl`, 0% default inflation), unit tests, localnet scripts.
- **Planned:** Web wallet (client-side signing), Go/PostgreSQL explorer & indexer, live monitoring dashboard, rate-limited testnet faucet, external audit, public testnet, and mainnet readiness review.
