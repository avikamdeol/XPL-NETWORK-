# Threat Model (`docs/THREAT_MODEL.md`)

## Scope

Covers `xpld` (Cosmos SDK `v0.55.2` + CometBFT `v0.40.x`), localnet/testnet operations, future web wallet, explorer/indexer, and testnet faucet.

| Threat | Vector | Mitigations (Implemented / Planned) | Residual Risk |
| :--- | :--- | :--- | :--- |
| **Double spending** | Conflicting txs or chain forks | CometBFT instant finality (`f < n/3`), sequence/nonce checks in `AnteHandler`, integer balances in `x/bank` | Compromised ≥ 1/3 or > 2/3 validator power can halt or fork |
| **Replay attacks** | Re-submitting signed tx on same or another chain | `chain_id` binding + per-account `sequence` number (or unordered tx nonce/timeout) | Cross-network replay if operators reuse the same `chain_id` |
| **Compromised validator** | Stolen `priv_validator_key.json` | `.gitignore` blocks key files; production plan requires HSM/TMKMS/remote signer & Sentry nodes | Single-host localnet keys are disposable and insecure by design |
| **Malicious transactions** | Oversized msgs, invalid signatures, integer overflow, malformed protobuf | Protobuf decoding validation, `AnteHandler` gas/fee/sig verification, `math.Int` arithmetic | Unaudited logic bugs; requires fuzzing & external audit |
| **RPC abuse / DoS** | Flooding public Tendermint RPC / REST / gRPC | Bind admin/local interfaces safely, disable `unsafe`/pprof publicly, put reverse proxy rate limits in front of public nodes | Public testnet needs DDoS protection & sentry architecture |
| **Key theft (wallet)** | Server compromise, XSS, phishing, logged mnemonics | Client-side signing only, zero backend key storage, no mnemonic logging, explicit tx preview before signing | User endpoint malware or phishing attacks |
| **Supply manipulation** | Unauthorized minting | Only `x/mint` holds `Minter` perm; module accounts blocked from direct sends; inflation set to `0%` in initial genesis | Governance takeover could alter `x/mint` params |
| **Governance attacks** | Flash-stake or low-turnout malicious upgrade/param proposal | Quorum, threshold, veto threshold, deposit requirement, voting period, unbonding lockup | Low initial stake distribution increases capture risk |
| **Supply-chain attacks** | Compromised Go/npm dependencies | Pinned `go.mod`/`go.sum`, CI checks (planned `govulncheck`, `npm audit`), official releases only | Upstream dependency compromise |
| **Indexer spoofing / drift** | PostgreSQL corruption or divergence from chain | PostgreSQL treated strictly as non-authoritative cache; full replay/re-index from RPC/blocks (planned M6) | Operational lag during re-indexing |
