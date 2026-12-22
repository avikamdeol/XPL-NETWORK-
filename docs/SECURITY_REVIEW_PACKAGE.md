# External Security Review Package (`docs/SECURITY_REVIEW_PACKAGE.md`)

> **Notice:** Internal unit tests, E2E checks, and fuzz tests are **not** an independent security audit. This index organizes the exact surface area for third-party auditors.

## Priority Review Surface
| Area | Files to Audit | Key Questions |
| :--- | :--- | :--- |
| App wiring & module order | `app/app.go`, `app/config.go`, `app/upgrades.go` | Pre/Begin/EndBlock order, InitGenesis/ExportGenesis order, omitted dummy handlers |
| Supply & mint permissions | `app/app.go` (`maccPerms`, `BlockedAddresses`), `app/genesis.go` | Can anything besides `x/mint` mint `uxpl`? Is inflation `0%` by default? |
| Tx validation & replay | `app/security_test.go`, `app/fuzz_test.go`, `AnteHandler` | Sig verification, chain-id binding, account_number, sequence, unordered tx options, min gas prices |
| Daemon defaults & DB | `cmd/xpld/cmd/commands.go`, `cmd/xpld/cmd/root.go` | `pebbledb` default, loopback RPC default, no hardcoded secrets |
| Genesis & export | `app/export.go`, `scripts/verify-genesis.sh`, `deploy/testnet-genesis/` | Determinism, zero embedded private keys, parameter integrity |
| Indexer SQL & API | `services/indexer/` | Parameterized SQL only, gap detection, reconciliation, CORS, headers, timeouts |
| Faucet abuse controls | `services/faucet/main.go` | Mainnet guard, concurrency quota reservation/refund, CAPTCHA check, no shell injection |
| Client-side wallet crypto | `apps/web/src/lib/vault.ts`, `apps/web/src/lib/chain.ts` | CosmJS `0.39.0`, `PBKDF2` 210k + `AES-256-GCM`, `BigInt` math, no secret logging |
| Edge proxy & infrastructure | `deploy/caddy/Caddyfile`, `deploy/nginx/xpl.conf`, `deploy/infra/` | Blocked unsafe RPC routes, CSP, HSTS, rate/conn limits, validator/RPC separation |

## Reproducible Audit Commands
```bash
go mod verify
go vet ./...
go test -race -v ./app/... ./cmd/...
go test -fuzz=FuzzTxDecode -fuzztime=30s ./app/...
go test -fuzz=FuzzBech32AddressParsing -fuzztime=30s ./app/...
(cd services/indexer && go vet ./... && go test -race -v ./...)
(cd services/faucet && go vet ./... && go test -race -v ./...)
(cd apps/web && npm audit && npx tsc --noEmit && npm run build)
```
