# XPL Network — Public Tester Program (`docs/PUBLIC_TESTER_PROGRAM.md`)

> **Status:** Prepared — pending live public testnet deployment (`xpl-testnet-1`). Zero tester statistics are fabricated before external participation actually occurs.

## How External Developers & Testers Participate
1. **Create a wallet** in the XPL Web Wallet (BIP-39 24-word mnemonic, client-side AES-256-GCM + PBKDF2 vault — never use real-value keys).
2. **Import an existing wallet** using a disposable test recovery phrase to confirm restoration produces the identical `xpl1…` address.
3. **Request test XPL** from the public testnet faucet (valueless tokens only; cooldown/IP/CAPTCHA enforced).
4. **Send transactions** to another tester address; verify pre-sign preview, fee (`0.001 XPL`), and confirmation height.
5. **Inspect transactions** in the Explorer (hash, sender, receiver, amount, fee, gas, timestamp).
6. **Delegate** test XPL to an active validator and verify staked balance & unbonding period.
7. **Vote on a real governance proposal** (`Yes` / `No` / `Abstain` / `No with Veto`).
8. **Connect via TypeScript SDK** (`packages/xpl-sdk`) and run balance/block/tx queries.
9. **Run an independent validator** following [VALIDATOR_ONBOARDING.md](VALIDATOR_ONBOARDING.md).
10. **Report bugs** via [BUG_REPORTING.md](BUG_REPORTING.md) (security bugs privately per [SECURITY.md](../SECURITY.md)).

## Tester Feedback Log (Populated Only After Real Runs)
| Date | Tester Handle | Platform | Flow Tested | Result | Issue Ref |
| :--- | :--- | :--- | :--- | :--- | :--- |
| — | *No external testers yet* | — | — | Pending public deployment | — |
