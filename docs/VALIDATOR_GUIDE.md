# Validator Guide (`docs/VALIDATOR_GUIDE.md`)

> Experimental documentation. Running multiple validator processes on a single machine is for protocol testing only and does **not** constitute decentralization.

## Validator Requirements (Public Testnet / Future Production)

- Dedicated hardened Linux/Unix server with automated security updates and firewall rules (expose **only** P2P port publicly, or run behind sentry nodes).
- Reliable SSD storage, monitoring, and alerting for missed blocks and disk usage.
- External key protection (HSM / KMS / TMKMS / remote signer) for any non-disposable network.
- Independent operator entity (distinct from core developers and other validators).

## Creating a Validator (CLI Example)

On an initialized, synced node:

```bash
xpld query bank balances <OPERATOR_ADDR> --node tcp://127.0.0.1:26657

xpld tx staking create-validator validator.json \
  --from <OPERATOR_KEY> \
  --chain-id xpl-local-1 \
  --gas auto \
  --gas-adjustment 1.3 \
  --fees 1000uxpl
```

*(Inspect exact JSON schema via `xpld tx staking create-validator --help` for Cosmos SDK `v0.55.2`.)*

## Operational Responsibilities

- Never run two consensus nodes with the same `priv_validator_key.json` simultaneously—this causes **double-signing** and permanent tombstoning/slashing.
- Back up `priv_validator_state.json` awareness when migrating nodes (do not reset signing height to 0 on a live validator).
- Monitor `xpld status` and `x/slashing` signing info continuously.
