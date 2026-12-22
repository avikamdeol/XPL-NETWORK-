# Explorer Guide (`docs/EXPLORER_GUIDE.md`)

> **Status:** Planned (Milestone 6).

## Design Principles

- **Authoritative Source:** CometBFT committed blocks and ABCI state via RPC/gRPC.
- **Non-Authoritative Index:** PostgreSQL stores searchable blocks, transactions, addresses, and validators for fast pagination and lookup—and can always be wiped and rebuilt from chain height 1.
- **Zero Fake Data:** Production/testnet explorer displays only real indexed chain data (or explicit `Unavailable` when unreachable). Sample fixtures are restricted to isolated UI previews.
