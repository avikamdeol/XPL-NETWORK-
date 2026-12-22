# Node Setup Guide (`docs/NODE_SETUP.md`)

> Experimental local/testnet documentation. Not approved for production mainnet.

## Build from Source

Prerequisites:
- Go `1.26.11+` (tested with Homebrew Go `1.27.5`)
- `make`, `jq`, `curl`, `git`

```bash
make build
./bin/xpld version
```

`make build` also creates a `./bin/xpl` symlink to `./bin/xpld`.

## Single-Node Localnet

```bash
./scripts/init-localnet.sh single
./scripts/start-localnet.sh single
./scripts/status.sh
```

## Multi-Validator Localnet (3 Validator Processes)

```bash
./scripts/init-localnet.sh multi
./scripts/start-localnet.sh multi
./scripts/status.sh
```

Local ports (strictly bound to `127.0.0.1`):

| Node | P2P | RPC | ABCI Proxy | REST API | gRPC |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `val0` | `26656` | `26657` | `26658` | `1317` (enabled) | `9090` |
| `val1` | `26666` | `26667` | `26668` | `1327` (disabled) | `9092` |
| `val2` | `26676` | `26677` | `26678` | `1337` (disabled) | `9094` |

## Stop / Reset

```bash
./scripts/stop-localnet.sh
./scripts/reset-localnet.sh
```

## Security Hardening Notes

- Never bind CometBFT RPC (`26657`) directly to `0.0.0.0` on a public host.
- Disable `pprof` and `unsafe` RPC routes on public nodes.
- Place any public read-only REST/RPC/gRPC endpoints behind a TLS-terminating reverse proxy with rate limiting and request allowlists.
- Keep `priv_validator_key.json` and `node_key.json` backed up securely and never committed to git.
