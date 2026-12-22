# Known Limitations (`docs/KNOWN_LIMITATIONS.md`)

1. **Experimental / Pre-Audit:** XPL Network has not been audited by an independent security firm and must not secure real-value assets.
2. **Ticker Conflict (`XPL`):** The ticker `XPL` is already actively used by the **Plasma** Layer-1 blockchain. Name, trademark, and ticker resolution are mandatory before public commercial release.
3. **Single-Host Localnet ≠ Decentralization:** Running `val0`, `val1`, and `val2` on one laptop tests software mechanics only.
4. **No EVM / Smart Contracts Yet:** XPL Network is currently a native Cosmos SDK v0.55.2 Layer-1 chain (transfers, staking, distribution, slashing, governance, upgrades, authz, feegrant). Do not claim EVM or CosmWasm compatibility unless added and tested.
5. **Local Workstation Missing Docker / PostgreSQL / Caddy:** The Docker Compose stack, PostgreSQL migrations, reverse proxy configs, and Prometheus configs are written and code-reviewed, but live container execution must be run on a host with Docker and PostgreSQL installed.
6. **No Public Testnet Deployed Yet:** No cloud servers, public domains, TLS certificates, or independent external operators have been provisioned.
7. **Browser Wallet Threat Model:** Browser-based wallets carry inherent XSS, extension, and device-malware risks. Use hardware wallets / dedicated devices for any high-value keys in the future.
8. **Go `1.27.5` `sonic/ast` Warning:** `bytedance/sonic v1.15.1` falls back safely to standard `encoding/json` on Go `1.27.x` with no correctness impact.
9. **Legacy `goleveldb` Incompatibility:** `xpld` defaults to pure-Go CockroachDB `pebbledb` because legacy `goleveldb` failed ABCI query height loading under SDK `v0.55.2` + `iavl v1.2.9` + Go `1.27.5`.
10. **Faucet Anti-Abuse Requires External CAPTCHA Keys:** Production public testnet faucet deployment requires configuring a CAPTCHA provider secret (e.g., Cloudflare Turnstile).
11. **Zero Market Price / No Exchange Listings:** XPL Coin is a valueless experimental asset. No market cap, trading volume, or price feed exists.
