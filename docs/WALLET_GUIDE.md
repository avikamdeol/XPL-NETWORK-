# Wallet Guide (`docs/WALLET_GUIDE.md`)

> **Status:** Planned (Milestone 5). Currently, accounts and transactions are managed locally through the `xpld keys` and `xpld tx` CLI.

## Planned Web Wallet Security Guarantees

- **100% Client-Side Keys:** Mnemonics and private keys remain strictly in browser memory / encrypted local vault; never sent to any backend.
- **No Custom Cryptography:** Standard BIP-39 / BIP-44 (`m/44'/118'/0'/0/0`) and Cosmos SDK / CosmJS compatible signing.
- **Explicit Pre-Sign Preview:** Displays chain ID, recipient, amount (`XPL` and `uxpl`), gas/fee, and phishing warning before signing.
- **No Secret Logging:** Zero mnemonics, private keys, or signatures in console logs, analytics, or crash reports.

## Current CLI Wallet Usage

```bash
# Local dev only — NEVER use --keyring-backend test for real value
xpld keys add mywallet --keyring-backend os
xpld keys list --keyring-backend os
```
