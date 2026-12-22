# Changelog (`docs/CHANGELOG.md`)

## Unreleased (`0.1.0-dev`)

### Added
- Initialized `xpl-network` repository (renamed from draft AD Network / AD Coin to **XPL Network / XPL Coin**).
- Pinned Cosmos SDK `v0.55.2` + CometBFT `v0.40.0` (Release Family 2026.1) with documented compatibility matrix.
- Flagged existing `XPL` ticker collision with Plasma in `docs/ADR/0002-project-identity-and-ticker-conflict.md`.
- Implemented `XPLApp` (`app/`) with native `uxpl` denom (`1 XPL = 1,000,000 uxpl`), `xpl` Bech32 prefixes, `x/mint` inflation disabled (`0%`) by default, restricted module permissions, and upgrade handler scaffolding.
- Implemented `xpld` daemon CLI (`cmd/xpld/`).
- Added unit tests (`app/app_test.go`, `cmd/xpld/cmd/root_test.go`).
- Added single-node and 3-validator localnet scripts (`scripts/`) and E2E transaction verification script.
- Added architecture, consensus, tokenomics, threat model, security policy, and milestone documentation.
