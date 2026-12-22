# Independent Validator Onboarding Package (`docs/VALIDATOR_ONBOARDING.md`)

> **Target Network:** XPL Network Public Testnet (`xpl-testnet-1` — Launch Candidate `v0.1.0-rc.1`)
> **Warning:** Testnet tokens carry **no monetary value**. Do **not** run multiple validators from one account/datacenter if participating in an independent testnet.

## 1. Minimum Hardware & Isolation Requirements
- **OS:** Ubuntu 24.04 LTS (dedicated host, separate provider/network from other operators).
- **CPU / RAM / Storage:** 4 vCPU · 8–16 GB RAM · 200 GB NVMe SSD (monitored for >80% usage).
- **Network:** Static IP, 1 Gbps recommended, sentry architecture strongly encouraged.
- **Security:** Separate validator signing host from all public RPC/REST/faucet endpoints.

## 2. Consensus Assumptions & Small-Validator-Set Risks
- CometBFT requires **strictly more than 2/3 (`> 66.67%`)** online honest voting power to commit blocks.
- **Why 4 validators (not 3) is the minimum for fault tolerance:**
  - With **3 equal validators** (`33.33%` each), losing **1 validator** leaves `66.67%` (NOT `> 2/3`), **halting consensus**. *(Empirically verified on `xpl-local-1` at block `#1443`.)*
  - With **4 equal validators** (`25%` each), losing **1 validator** leaves `75%` (`> 2/3`), so block production continues uninterrupted.
- Any single entity controlling `≥ 1/3` stake can halt the chain; `> 2/3` can forge state transitions.

## 3. Server Setup & Binary Verification
```bash
# Run bootstrap script on a clean Ubuntu 24.04 LTS server
sudo bash deploy/infra/setup-ubuntu-node.sh validator

# Download release candidate binary & SHA256SUMS (published upon tagged release)
sha256sum -c SHA256SUMS
sudo install -m 0755 xpld /usr/local/bin/xpld
sudo ln -sf /usr/local/bin/xpld /usr/local/bin/xpl
xpld version
```

## 4. Initialize, Verify Genesis, and Join
```bash
xpld init "<YOUR_UNIQUE_MONIKER>" --chain-id xpl-testnet-1 --home ~/.xpld

# Download published testnet genesis.json and VERIFY its exact SHA-256 hash:
sha256sum ~/.xpld/config/genesis.json
# MUST match the published genesis hash before starting!

# Configure persistent_peers / seeds (from published testnet manifest)
# Keep minimum-gas-prices = "0.0025uxpl" and app-db-backend = "pebbledb" in app.toml

# Install systemd unit and start
sudo cp deploy/infra/xpld.service /etc/systemd/system/xpld.service
sudo systemctl daemon-reload && sudo systemctl enable --now xpld
sudo journalctl -u xpld -f
```

## 5. Key Management & Double-Sign Prevention
- **Never** run two nodes with the same `priv_validator_key.json` simultaneously (causes permanent tombstoning + slashing).
- Use `tmkms` / HSM / KMS remote signing for persistent public testnets and any future mainnet.
- Back up `priv_validator_key.json` and `node_key.json` **encrypted offline** — never share or commit them.

## 6. Monitoring, Upgrades & Recovery
- Monitor block height, `catching_up`, peer count, disk space, memory, and `x/slashing` missed blocks using `deploy/monitoring/prometheus.yml` + `alerts.yml`.
- **Upgrades:** Wait for an approved `x/gov` `MsgSoftwareUpgrade` plan, verify the new binary checksum, swap binary cleanly at the upgrade height, and restart `xpld`.
- **Recovery:** If a node falls behind or corrupts PebbleDB, restore from a verified snapshot or resync from genesis/state-sync — **never** reset `priv_validator_state.json` to height `0` on an active validator key.
