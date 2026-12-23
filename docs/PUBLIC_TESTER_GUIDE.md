# Public Tester Guide (`docs/PUBLIC_TESTER_GUIDE.md`)

> **Disclaimer:** Testnet `XPL` / `uxpl` coins have **zero monetary value**, cannot be traded or redeemed, and are strictly for testing.

## Complete New-Tester Journey
1. Open the XPL Network web UI (local preview: `http://127.0.0.1:5173/`).
2. Read the **Overview** page — confirm the network badge (`xpl-local-1` vs `xpl-testnet-1`), live block height, `0%` inflation, and *"Market price unavailable"* honesty notice.
3. Open **Wallet** → **Create New Wallet** → write down your 24-word BIP-39 phrase offline → confirm backup → encrypt locally with an 8+ character password.
4. Open **Receive** → copy your `xpl1…` address (or scan QR).
5. Request test XPL from **Faucet** *(or on localnet, send from disposable `alice` account)*.
6. Send XPL via **Wallet → Send**, review the pre-sign `<dialog>` (**From, To, Amount, Fee, Total Debit, Network**), and confirm.
7. Paste the tx hash into **Explorer** to verify confirmed block height, sender, recipient, amount, fee, and gas.
8. Inspect active validators in **Explorer → Validators**.
9. Open **Staking** → delegate test XPL to a validator (note: rewards are not guaranteed; unbonding is 21 days) and claim rewards.
10. Open **Governance** → inspect live proposals (on localnet, proposal **#1** is live!) and vote `Yes` / `No` / `Abstain` / `No with Veto`.
11. Open **Developers** → test cURL, `xpld` CLI, Go, and `@xpl-network/sdk` snippets.
12. Report non-security bugs per [BUG_REPORTING.md](BUG_REPORTING.md); report security bugs privately per [SECURITY.md](../SECURITY.md).
