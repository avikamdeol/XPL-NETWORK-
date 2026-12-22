# ADR-0002: Project Identity and Ticker Conflict Finding

- **Status:** Open — Verification Required Before Public Release
- **Date:** 2026-12-22

## Context
The original specification proposed *AD Network / AD Coin (`ADC`)*. The project owner instructed renaming the project to **XPL Network / XPL Coin (`XPL`)**.

## Finding (Public Search, 2026-12-22)
A web search for `"XPL" cryptocurrency ticker coin network conflict` identified an **existing Layer-1 blockchain called Plasma using the native ticker `XPL`**, actively traded on major cryptocurrency exchanges and listed on CoinGecko and CoinMarketCap.

## Decision
- Proceed with engineering and local development using the requested working identity:
  - Name: **XPL Network** / **XPL Coin**
  - Working Ticker: **`XPL`**
  - Base Denom: **`uxpl`** (`1 XPL = 1,000,000 uxpl`)
  - Local Chain ID: **`xpl-local-1`**
  - Binary: **`xpld`**
  - Bech32 Prefix: **`xpl`**
- **Block public mainnet launch and trademark/exchange filings** until legal counsel and the project owner resolve the `XPL` ticker and brand conflict (e.g., selecting a globally unique ticker and confirming no trademark infringement).

## Consequences
Denomination constants are centralized in `app/config.go` and `configs/network-params.json` so a pre-genesis rename remains clean and auditable if needed.
