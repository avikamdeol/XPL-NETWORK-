# ADR-0003: Monetary Parameters, Integer Arithmetic, and Disabled Initial Inflation

- **Status:** Accepted
- **Date:** 2026-12-22

## Context
The specification mandates:
- Native denomination `uxpl` (`1 XPL = 1,000,000 uxpl`).
- Integer-only balance arithmetic (zero floating-point financial calculations).
- No arbitrary public minting.
- Inflation disabled in the initial testnet unless explicitly enabled for a documented test.

## Decision
1. All on-chain balances, transfers, staking bonds, fees, and supply use Cosmos SDK integer `cosmossdk.io/math.Int` / `sdk.Coins` in `uxpl`.
2. In `x/bank` denomination metadata, `uxpl` has exponent `0` and `XPL` has exponent `6`.
3. Only the `mint` module account holds the `authtypes.Minter` permission; no user account or RPC endpoint can mint arbitrarily.
4. Initial localnet/testnet genesis explicitly sets `mint.params.inflation_min = "0.000000000000000000"`, `mint.params.inflation_max = "0.000000000000000000"`, and `mint.params.inflation_rate_change = "0.000000000000000000"`, disabling block-reward inflation by default.
5. `staking.params.bond_denom`, `mint.params.mint_denom`, `gov.params.min_deposit` / `expedited_min_deposit`, and `crisis`/fee defaults all use `uxpl`.
6. Minimum gas prices default to `0.0025uxpl` in `app.toml` template (overridable by validators; localnet test scripts may configure explicit fees).
7. Transaction fees go to `authtypes.FeeCollectorName`, then are distributed by `x/distribution` (default community tax + validator commission + proportional delegator rewards).

## Consequences
Supply remains strictly fixed at genesis supply unless changed via an explicit on-chain governance proposal and/or documented test configuration. No fixed financial returns are promised.
