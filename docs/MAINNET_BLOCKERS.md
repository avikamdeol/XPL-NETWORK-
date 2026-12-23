# Mainnet Blockers & Brand/Legal Review (`docs/MAINNET_BLOCKERS.md`)

> **Mainnet Status: STRICTLY BLOCKED.** Do not deploy mainnet or conduct any token sale/offering.

## 1. Branding & Ticker Conflict (Mandatory Gate)
- **Known conflict:** The provisional ticker **`XPL`** is actively used by **Plasma**, an existing Layer-1 blockchain network listed on major exchanges.
- **Required actions before public commercial release:**
  - Conduct formal trademark clearance across target jurisdictions.
  - Evaluate unambiguous alternative tickers and project names.
  - Verify domain and social-handle ownership.
  - Obtain written legal sign-off (explicitly confirming no affiliation or confusion with Plasma).

## 2. Tokenomics & Economic Review
- **Current localnet/testnet config:** `uxpl` (`1 XPL = 1,000,000 uxpl`), `0%` inflation, sole minter `x/mint`, 21-day unbonding, `10 XPL` min gov deposit, `2%` default community tax.
- **Pending decisions before mainnet genesis:** Final total supply, genesis allocation table, lockups/vesting schedules, treasury governance rules, inflation policy, and enforceable supply cap (if any). **Do not invent price, market cap, or exchange listings.**

## 3. Security & Operational Blockers
- Independent third-party protocol & wallet security audit (not started).
- Ubuntu 24.04 AMD64/ARM64 runtime & Docker Compose validation.
- 4+ independent external validator operators with HSM/TMKMS remote signing.
- 14-day continuous public testnet soak test + backup/restore drill.
- Formal incident response plan & bug bounty program.

## 4. Legal & Regulatory Review
- Review applicable cryptocurrency, digital-asset, tax, and securities/offering regulations with qualified legal counsel in target jurisdictions (including India) before any public commercial operations.
