# ADR-0001: Build XPL Network on Cosmos SDK and CometBFT

- **Status:** Accepted
- **Date:** 2026-12-22

## Context
XPL Network requires an independent Layer-1 blockchain with native asset transfers, staking, validator voting, slashing, fee distribution, on-chain governance, and upgradeability—without writing unaudited consensus algorithms or custom cryptography, and without wrapping an ERC-20 token.

## Decision
Build `xpld` using **Go**, **Cosmos SDK `v0.55.2`**, and **CometBFT `v0.40.x`** (Release Family 2026.1), explicitly registering standard audited modules (`auth`, `vesting`, `bank`, `staking`, `distribution`, `slashing`, `mint`, `gov`, `upgrade`, `evidence`, `authz`, `feegrant`, `consensus`, `epochs`, `genutil`).

## Consequences
- Inherits battle-tested BFT consensus (`f < n/3` fault tolerance), Ed25519 validator consensus signing, secp256k1 account signing, and deterministic protobuf state encoding.
- Avoids `simapp`'s dummy random vote extension handler (`VoteExtensionHandler`), which is explicitly marked test-only.
- Keeps module wiring explicit in `app/app.go` rather than hiding consensus-critical orderings behind opaque magic.
