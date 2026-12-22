# Security Audit Checklist (`docs/SECURITY_AUDIT_CHECKLIST.md`)

> Passing internal or automated tests does **not** constitute a security audit. An independent qualified third party must audit XPL Network before any mainnet or real-value deployment.

## A. Blockchain & Consensus
- [x] Standard audited consensus (`CometBFT v0.40.0`) — no custom consensus
- [x] Standard audited crypto (`secp256k1`, `ed25519`) — no custom primitives
- [x] Integer-only arithmetic (`math.Int` / `sdk.Coins` in `uxpl`)
- [x] Only `x/mint` holds `authtypes.Minter` permission
- [x] Direct sends to module accounts blocked (except `x/gov` deposit recipient)
- [x] Initial inflation explicitly disabled (`0%`)
- [x] Test-only dummy `VoteExtensionHandler` omitted from `XPLApp`
- [x] Test-only `testdata_pulsar` query service omitted
- [x] Genesis rejects mismatched `chain_id` on `InitChain`
- [ ] Unit/E2E verification of invalid signature, malformed tx, replay, wrong account number (`app/security_test.go` + `scripts/test-security-e2e.sh`)
- [ ] Fuzz testing of tx decoding & genesis validation
- [ ] Coordinated height-based upgrade rehearsal on multi-node testnet
- [ ] External third-party protocol audit

## B. Wallet & Frontend
- [x] Non-custodial client-side signing only (CosmJS `0.39.0`, no deprecated `elliptic`)
- [x] `npm audit` reports `0` vulnerabilities
- [x] Encrypted local vault uses `PBKDF2` SHA-256 (210,000 iterations) + random 16-byte salt + random 12-byte IV + `AES-256-GCM`
- [x] Mnemonics, private keys, and passwords never transmitted or logged
- [x] Pre-sign native `<dialog>` confirmation showing network, sender, recipient, amount, fee, total debit
- [x] Zero fake prices, market caps, APYs, or fabricated transactions
- [ ] Content-Security-Policy (CSP) headers enforced at reverse proxy in production
- [ ] Optional Argon2id KDF & hardware wallet (Ledger) support evaluated
- [ ] External frontend/wallet security audit

## C. Infrastructure, Indexer & Faucet
- [x] Localnet RPC/REST/gRPC bound strictly to `127.0.0.1`
- [x] `.gitignore` excludes private keys, `.localnet/`, `.env`, `priv_validator_key.json`, `node_key.json`
- [ ] Parameterized SQL queries only in Go indexer (no string interpolation)
- [ ] Rate limiting, timeouts, request-size limits, and strict CORS on public proxy
- [ ] Faucet restricted strictly to testnet mode with cooldown, IP limit, daily cap, and CAPTCHA hook
- [ ] `govulncheck` run clean in CI
- [ ] Validator remote signer / HSM (TMKMS) configured on public testnet/mainnet
- [ ] Independent operator pentest & DDoS resilience test
