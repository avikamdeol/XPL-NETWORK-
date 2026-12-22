# Security Policy (`SECURITY.md`)

## Status Notice

XPL Network (`xpld`) is **experimental, pre-audit software**. Do **not** deploy it to secure real-value assets or run it on an untrusted public network as production infrastructure.

## Responsible Disclosure

If you discover a security vulnerability in XPL Network (consensus, transaction validation, key handling, RPC exposure, indexer, wallet, or faucet):

1. **Do not** open a public GitHub issue or exploit the vulnerability against any shared/public testnet.
2. Prepare a concise report including:
   - Affected component and commit/tag.
   - Reproduction steps (preferably against a local disposable `xpl-local-1` node).
   - Impact assessment (e.g., funds theft, chain halt, DoS, state divergence, key exposure).
   - Suggested remediation, if known.
3. Send the report privately to the project security contact *(configure a dedicated PGP-backed security mailbox before launching any public testnet; placeholder: `security@xpl-network.invalid`)*.
4. Allow reasonable coordinated disclosure time before public release.

## Hard Security Rules for Contributors & Operators

- **Never** commit private keys, validator keys (`priv_validator_key.json`, `node_key.json`), mnemonics, API tokens, or `.env` files.
- **Never** store user private keys or recovery phrases in any backend database, API server, or log stream.
- **Never** disable signature verification, sequence checking, or CometBFT consensus checks.
- **Never** expose unrestricted RPC/gRPC/admin endpoints (`pprof`, `unsafe`, unrestricted `tx` broadcast) directly to the public internet; place read APIs behind reverse proxies with TLS, rate limiting, and method allowlists.
- **Never** introduce custom unaudited cryptography or custom consensus rules.
- **Never** run production validators with `--keyring-backend test`.
- **Never** claim passing unit or integration tests prove blockchain security. An independent third-party security audit is mandatory before any mainnet consideration.

## Known Pre-Launch Security Prerequisites

- Independent protocol & cryptography integration audit.
- Fuzzing of transaction decoding, genesis validation, and indexer ingestion.
- Validator key isolation (HSM / KMS / TMKMS / remote signer).
- Dependency vulnerability scanning (`govulncheck`, `npm audit`, SBOM generation).
- Incident response runbook & coordinated emergency halt/upgrade drills.
