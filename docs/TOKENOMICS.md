# Tokenomics (`docs/TOKENOMICS.md`)

> **Important Notice:** XPL Coin is an experimental test asset. No fixed financial returns, APY, staking yields, or market value are promised.
>
> **Ticker Conflict Notice:** `XPL` is already used by the existing **Plasma** Layer-1 blockchain. A name/ticker/trademark conflict check is **required before any public release**.

## Denominations

- **Working Name:** XPL Coin
- **Working Ticker:** `XPL` *(subject to conflict resolution)*
- **Smallest Unit (Base Denom):** `uxpl`
- **Conversion:** `1 XPL = 1,000,000 uxpl` (integer arithmetic only; no floats)

## Supply & Issuance Controls

- **Localnet / Initial Testnet Inflation:** **Disabled (`0%`)** by default in `app/genesis.go` (`inflation_min = 0`, `inflation_max = 0`, `inflation_rate_change = 0`).
- **Minting Authority:** Restricted strictly to the `x/mint` module account (`authtypes.Minter`). No external account or RPC endpoint can mint `uxpl`.
- **Burning:** Only through explicitly authorized protocol mechanisms (`x/staking` slashing, `x/gov` vetoed/failed deposit burn).

## Transaction Fee Flow

1. Every state-changing transaction pays a fee in `uxpl` (default node template `minimum-gas-prices = "0.0025uxpl"`, configurable per validator).
2. The `AnteHandler` deducts transaction fees into the `fee_collector` module account.
3. During `BeginBlock`, `x/distribution` allocates collected fees:
   - **Community Tax:** Configurable parameter in `x/distribution` (Cosmos SDK default: `2%` to the community pool; customizable via genesis or governance).
   - **Validator Commission:** Configurable per validator (bounded by `commission-max-rate` and `commission-max-change-rate`).
   - **Delegator Share:** Remaining fees allocated proportionally to bonded stake (including the validator's self-delegation).
4. Rewards are withdrawn explicitly via `x/distribution` messages—never assumed or hardcoded as fixed returns.

## Configurable Economic Parameters (Localnet Defaults)

- Bond / Stake Denom: `uxpl`
- Unbonding Period: configurable in `staking.params.unbonding_time` (SDK default `1814400s` / 21 days for mainnet-style setups; shortened in disposable localnet testing if explicitly documented)
- Governance Min Deposit: `10000000uxpl` (10 XPL) in default localnet genesis
- Governance Expedited Min Deposit: `50000000uxpl` (50 XPL) in default localnet genesis
- All final mainnet supply, allocation, vesting, and inflation parameters require dedicated economic modeling and legal review prior to any mainnet genesis.
