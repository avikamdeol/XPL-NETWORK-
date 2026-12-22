# API Reference (`docs/API_REFERENCE.md`)

> Endpoints below are provided by Cosmos SDK `v0.55.2` + CometBFT `v0.40.x` in `xpld`. On localnet, all endpoints bind strictly to `127.0.0.1` (never expose unrestricted RPC publicly).

## Localnet Default Endpoints (`val0`)

| Interface | Local Address | Status |
| :--- | :--- | :--- |
| CometBFT RPC | `http://127.0.0.1:26657` | Enabled |
| REST / gRPC-Gateway | `http://127.0.0.1:1317` | Enabled on `val0` only |
| gRPC | `127.0.0.1:9090` | Enabled |
| P2P | `tcp://127.0.0.1:26656` | Enabled |

## Common CometBFT RPC Queries

- Node & sync status: `GET /status`
- Peer count & network info: `GET /net_info`
- Latest block: `GET /block`
- Block at height: `GET /block?height=10`
- Block results: `GET /block_results?height=10`
- Validators: `GET /validators`
- Transaction lookup: `GET /tx?hash=0x<HASH>`

## Common REST / gRPC-Gateway Queries (`val0:1317`)

- Balances: `GET /cosmos/bank/v1beta1/balances/{address}`
- Denom balance: `GET /cosmos/bank/v1beta1/balances/{address}/by_denom?denom=uxpl`
- Total supply: `GET /cosmos/bank/v1beta1/supply`
- Denom metadata: `GET /cosmos/bank/v1beta1/denoms_metadata`
- Account info: `GET /cosmos/auth/v1beta1/accounts/{address}`
- Validators: `GET /cosmos/staking/v1beta1/validators`
- Mint inflation: `GET /cosmos/mint/v1beta1/inflation`
- Gov proposals: `GET /cosmos/gov/v1/proposals`
- Broadcast tx: `POST /cosmos/tx/v1beta1/txs`

## Common CLI Commands (`xpld`)

```bash
# Node status
xpld status --node tcp://127.0.0.1:26657

# Query balance & supply
xpld query bank balances <xpl_addr> --node tcp://127.0.0.1:26657
xpld query bank total-supply --node tcp://127.0.0.1:26657

# Send uxpl
xpld tx bank send <from> <to> 1000000uxpl \
  --chain-id xpl-local-1 --node tcp://127.0.0.1:26657 --fees 1000uxpl

# Query tx
xpld query tx <TXHASH> --node tcp://127.0.0.1:26657
```
