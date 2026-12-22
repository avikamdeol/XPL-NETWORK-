# Dependency Compatibility Matrix

Verified directly against official GitHub releases and `go.mod` manifests on **2026-12-22**.

## Selected Stack: Cosmos Release Family 2026.1

| Component | Module / Tool | Pinned / Target Version | Verified Source |
| :--- | :--- | :--- | :--- |
| Go Toolchain | `go` | `go 1.26.11` (directive) / Homebrew `1.27.5` | `cosmos/cosmos-sdk@v0.55.2/go.mod` |
| Cosmos SDK | `github.com/cosmos/cosmos-sdk` | `v0.55.2` (released `2026-12-05`) | GitHub release `v0.55.2` |
| Cosmos SDK Store | `github.com/cosmos/cosmos-sdk/store/v2` | `v2.0.0` | `simapp/go.mod@v0.55.2` |
| CometBFT | `github.com/cometbft/cometbft` | `v0.40.0` (matches SDK `v0.55.2` `go.mod`; `v0.40.1` available) | `cosmos/cosmos-sdk@v0.55.2/go.mod` |
| Cosmos API | `cosmossdk.io/api` | `v1.1.0` | `simapp/go.mod@v0.55.2` |
| Cosmos Client v2 | `cosmossdk.io/client/v2` | `v2.11.0` | `simapp/go.mod@v0.55.2` |
| Cosmos Collections | `cosmossdk.io/collections` | `v1.4.0` | `cosmos-sdk@v0.55.2/go.mod` |
| Cosmos Core | `cosmossdk.io/core` | `v1.1.0` | `simapp/go.mod@v0.55.2` |
| Cosmos Log v2 | `cosmossdk.io/log/v2` | `v2.1.0` | `simapp/go.mod@v0.55.2` |
| Cosmos Math | `cosmossdk.io/math` | `v1.5.3` | `simapp/go.mod@v0.55.2` |
| Confix | `cosmossdk.io/tools/confix` | `v0.1.2` | `simapp/go.mod@v0.55.2` |
| Cosmos DB | `github.com/cosmos/cosmos-db` | `v1.1.3` | `simapp/go.mod@v0.55.2` |
| Gogo Proto | `github.com/cosmos/gogoproto` | `v1.7.2` | `simapp/go.mod@v0.55.2` |
| Cobra | `github.com/spf13/cobra` | `v1.10.2` | `simapp/go.mod@v0.55.2` |
| Viper | `github.com/spf13/viper` | `v1.21.0` | `simapp/go.mod@v0.55.2` |
| Testify | `github.com/stretchr/testify` | `v1.12.1` | `simapp/go.mod@v0.55.2` |

## Alternative Release Family Noted (Not Selected)

- **Release Family 2025.1**: Cosmos SDK `v0.53.9` (`2026-12-05`) with CometBFT `v0.38.26`, Go `1.25.0`.
- **Rationale for selecting `v0.55.2`:** Official current stable release family (`2026.1`), latest security/bug fixes, built-in `store/v2`, `blockexec`, and `x/epochs`, and clean compatibility with Homebrew Go `1.27.5`.

## Key API Differences Verified in Cosmos SDK `v0.55.2` (vs. older v0.50/v0.53 guides)

1. Logger package is `cosmossdk.io/log/v2` (not `cosmossdk.io/log`).
2. Store types package is `github.com/cosmos/cosmos-sdk/store/v2/types` (not `cosmossdk.io/store/types`).
3. `baseapp/blockexec.Apply(...)` is used to wire the block executor.
4. `authkeeper.NewAccountKeeper` supports `authkeeper.WithUnorderedTransactions(true)`.
5. `stakingkeeper.NewKeeper` requires `authcodec.NewBech32Codec(...)` for validator and consensus address codecs.
6. `govkeeper.NewKeeper` takes `app.DistrKeeper` and `govkeeper.NewDefaultCalculateVoteResultsAndVotingPower(app.StakingKeeper)`.
7. `slashingkeeper.NewKeeper` takes `legacyAmino` explicitly.
8. `evidencekeeper.NewKeeper` takes `runtime.ProvideCometInfoService()`.
9. `simapp` removes `circuit`, `group`, `nft`, `protocolpool` from the default mounted store list.

## Local Workstation Tooling Status (2026-12-22)

| Tool | Status | Notes |
| :--- | :--- | :--- |
| macOS arm64 (Darwin 27.2.0) | Present | Apple Silicon |
| Homebrew | `7.0.12` | Available |
| Go | Installing (`1.27.5`) | Via `brew install go` |
| Git | `2.51.2` | Present |
| Node.js / npm | `v25.2.1` / `11.6.2` | Present (for future Wallet/Explorer) |
| `protoc` | Present | Via Homebrew |
| `make`, `jq`, `curl`, `python3` | Present | Present |
| Docker / Docker Compose | Not installed | Required for containerized multi-node localnet (can also run local multi-process binaries) |
| PostgreSQL (`psql`) | Not installed | Required for Milestone 6 Explorer indexer |
| `buf` | Not installed | Optional until custom protobuf modules are added |

## Observed Runtime Compatibility Findings (2026-12-22)

1. **`app-db-backend`: PebbleDB required instead of legacy GoLevelDB.**
   - On `cosmos-sdk v0.55.2` + `iavl v1.2.9` + `cosmos-db v1.1.3` + Go `1.27.5` (macOS arm64), `syndtr/goleveldb` failed `CreateQueryContextWithCheckHeader` with `version does not exist` even for the latest committed block height (reproduced deterministically in `app/app_test.go`).
   - Switching to pure-Go **`pebbledb`** (`github.com/cockroachdb/pebble v1.1.5`, no CGO required) resolved the issue completely and passed all query-context and live multi-validator tests.
   - `cmd/xpld/cmd/commands.go` and `scripts/init-localnet.sh` now default `app-db-backend = "pebbledb"`.
2. **Harmless `sonic/ast` fallback warning on Go `1.27.5`:**
   - `bytedance/sonic v1.15.1` warns that it only enables fast AST on Go `<= 1.26` and automatically falls back to standard `encoding/json`. No correctness impact observed.
