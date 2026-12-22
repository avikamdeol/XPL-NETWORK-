# Bug Reporting Guide (`docs/BUG_REPORTING.md`)

Thank you for testing XPL Network (`v0.1.0-rc.2`).

## Security Vulnerabilities
**Do NOT file public issues for security bugs.** Follow [SECURITY.md](../SECURITY.md) for private responsible disclosure.

## Non-Security Bug Reports
Include:
1. **Component:** `xpld` / `xpl-indexer` / `xpl-faucet` / `apps/web` / `packages/xpl-sdk` / scripts.
2. **Version / Commit:** Output of `xpld version` and release tag (`v0.1.0-rc.2`).
3. **Environment:** OS, architecture (`amd64` / `arm64`), Go/Node/browser version.
4. **Network:** `xpl-local-1` or `xpl-testnet-1`.
5. **Exact Steps to Reproduce** + sanitized log snippet (**never** include mnemonics, private keys, or passwords).
6. **Expected vs. Actual Behavior** (include tx hash or block height if on-chain).
