# XPL Network Architecture (`docs/ARCHITECTURE.md`)

## 1. High-Level Design

XPL Network is an independent, modular Layer-1 application-specific blockchain implemented in Go on **Cosmos SDK `v0.55.2`** and **CometBFT `v0.40.x`**.

- **Consensus layer:** CometBFT BFT state-machine replication (P2P gossip, mempool, block proposal/voting/commit, slashing evidence).
- **Application layer (`XPLApp`):** Deterministic state machine in `app/app.go` exposing ABCI 2.0 via `baseapp.BaseApp`.
- **Persistence:** `cosmos-db` (GoLevelDB/Pebble via `store/v2` IAVL Merkleized multi-store).
- **Client interfaces:** `xpld` CLI (Cobra + AutoCLI), CometBFT RPC, gRPC, gRPC-Gateway REST API.
- **Off-chain indexing (planned M6):** Separate Go indexer writing committed block/tx/event data into PostgreSQL. **PostgreSQL is never the authoritative ledger.**

## 2. Mounted Modules & Permissions

| Module | Role | Module Account Permissions |
| :--- | :--- | :--- |
| `auth` | Accounts, sequence numbers, signature verification, unordered tx support | `fee_collector`: none |
| `vesting` | Delayed/continuous vesting accounts | — |
| `bank` | Native `uxpl` balances, transfers, supply accounting, denom metadata | — |
| `staking` | Validators, delegations, unbonding, redelegations, voting power | `bonded_tokens_pool` / `not_bonded_tokens_pool`: `burner, staking`; key rotation fee pool: `burner` |
| `distribution` | Fee collection distribution, community pool, validator commission & rewards | `distribution`: none |
| `slashing` | Downtime jailing and double-sign slashing | — |
| `mint` | Protocol-controlled supply issuance (inflation **0%** by default in localnet/testnet) | `mint`: `minter` (only module with mint privilege) |
| `gov` | On-chain proposals, deposits, voting, quorum/threshold execution | `gov`: `burner` (authority for governance-gated params & upgrades) |
| `upgrade` | Coordinated height-based software upgrades & store migrations | — |
| `evidence` | Misbehavior evidence submission & routing | — |
| `authz` | Scoped delegated message execution | — |
| `feegrant` | Fee allowance grants | — |
| `consensus` | On-chain CometBFT consensus parameters | — |
| `epochs` | Epoch timer hooks (available for future modules) | — |
| `genutil` | Genesis transaction collection & validation | — |

## 3. Address & Denomination Configuration

- **Account prefix:** `xpl` (`xplpub`)
- **Validator operator prefix:** `xplvaloper` (`xplvaloperpub`)
- **Consensus node prefix:** `xplvalcons` (`xplvalconspub`)
- **Base denomination:** `uxpl` (integer only)
- **Display denomination:** `XPL` (`1 XPL = 1,000,000 uxpl`)
- **Default SLIP-44 coin type:** `118` *(working default; evaluate dedicated registry entry before mainnet)*
- **Local chain ID:** `xpl-local-1`

## 4. Security Boundaries

1. **Blocked module addresses:** All module accounts except `gov` (deposit recipient) are blocked from direct external bank sends.
2. **No arbitrary minting:** Only `x/mint` holds `authtypes.Minter`. No RPC or user transaction can mint `uxpl`.
3. **No dummy vote extensions:** Unlike `simapp`, `XPLApp` omits the test-only random `VoteExtensionHandler`.
4. **Key separation:** Node consensus keys (`priv_validator_key.json`) and operator/user keys remain strictly outside the public API surface.
5. **Governance authority:** Protocol parameter updates and software upgrades route through the `gov` module account authority.
