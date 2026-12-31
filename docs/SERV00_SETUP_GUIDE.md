# XPL Network — Serv00 Free Always-On Hosting Guide (FreeBSD)

> **Honest scope & limitations:**
> - **Experimental single-node preview only** — runs 24/7 with your Mac off, so anyone can open `https://xpl.xploreon.space`, inspect live blocks, create wallets, and send test XPL.
> - **Not decentralized:** One free host is a single validator (`chain_id: xpl-testnet-preview-1`, separate from the reserved multi-operator `xpl-testnet-1` genesis manifest).
> - **Tight free-tier resources:** Serv00 free accounts have **512 MB RAM** and **3 GB SSD**. Run **1 `xpld` node + the lightweight CORS proxy** only (no Docker, no heavy extra services on the same account).
> - **Maintenance rules:** Log in at least once every **90 days** so Serv00 doesn't delete the account. Heavy CPU mining is prohibited (XPL uses CometBFT PoS at ~0.2% CPU).
> - **Never** share or commit your SSH password, validator keys, or wallet recovery phrase.

---

## Step 1 — Save your details from the Serv00 approval email

When Serv00 approves your free account, write down these 4 values privately (do **not** paste your password into chat):
- `SERVER` — e.g. `s3.serv00.com`
- `SERVER_IP` — the server's IPv4 address (shown in DevilWEB → **IP addresses** / **Additional info**)
- `USER` — your Serv00 username
- `PASS` — your SSH password

---

## Step 2 — Upload `xpld` (FreeBSD) and the CORS proxy from your Mac

Open **Mac Terminal** and replace `<USER>` and `<SERVER>` with yours:

```bash
cd /Users/avikamdeol/.gemini/antigravity/scratch/xpl-network

# Create app folder on Serv00
ssh <USER>@<SERVER> "mkdir -p ~/xpl-node"

# Upload the FreeBSD amd64 binary, SHA-256 checksum, and CORS proxy
scp release/freebsd/xpld release/freebsd/SHA256SUMS scripts/local-public-proxy.mjs <USER>@<SERVER>:~/xpl-node/
```

*(If `release/freebsd/xpld` doesn't exist, rebuild it on your Mac with:)*
```bash
mkdir -p release/freebsd
CGO_ENABLED=0 GOOS=freebsd GOARCH=amd64 go build -buildvcs=false -trimpath -mod=readonly -ldflags="-s -w -buildid=" -o release/freebsd/xpld ./cmd/xpld
shasum -a 256 release/freebsd/xpld > release/freebsd/SHA256SUMS
```

---

## Step 3 — Enable custom binaries (`BinExec`) & reserve 3 ports

SSH into Serv00:
```bash
ssh <USER>@<SERVER>
```

Run inside the Serv00 SSH shell:
```bash
# 1. Verify binary checksum & make executable
cd ~/xpl-node
sha256 -q xpld && cat SHA256SUMS  # FreeBSD: confirm both hashes match!
chmod +x ~/xpl-node/xpld

# 2. Allow running your own binaries (required on Serv00)
# Prefer DevilWEB panel -> Additional services -> Run your own applications -> Enabled
devil binexec on || true

# 3. Reserve 3 TCP ports (guaranteed not to collide with other users)
devil port add random TCP xpl-proxy
devil port add random TCP xpl-rpc
devil port add random TCP xpl-api

# 4. Print your 3 assigned port numbers and write them down!
devil port list
```

*(If `devil binexec on` isn't available in shell, enable it in **DevilWEB panel → Additional services → Run your own applications → Enabled**.)*

Note down your 3 assigned port numbers:
- `PROXY_PORT` (labeled `xpl-proxy`)
- `RPC_PORT` (labeled `xpl-rpc`)
- `API_PORT` (labeled `xpl-api`)

*(Note: After enabling `BinExec`, Serv00 may ask you to log out and SSH back in once — run `exit`, then `ssh <USER>@<SERVER>` again.)*

---

## Step 4 — Initialize your fresh preview blockchain (inside Serv00 SSH)

Replace `<RPC_PORT>` and `<API_PORT>` with your real numbers from `devil port list`. Also pick two unused high local numbers for `P2P_PORT` and `ABCI_PORT` (e.g. `RPC_PORT + 100` or just adjust if `address already in use`):

```bash
export CHAIN_ID="xpl-testnet-preview-1"
export HOME_DIR="$HOME/.xpld"
export RPC_PORT=<RPC_PORT>
export API_PORT=<API_PORT>
export P2P_PORT=<ANY_UNUSED_LOCAL_PORT_E.G_36656>

# 1. Initialize node home
~/xpl-node/xpld init xpl-serv00-1 --chain-id "$CHAIN_ID" --home "$HOME_DIR"

# 2. Create a validator/treasury key (SAVE the 24-word mnemonic offline!)
~/xpl-node/xpld keys add validator --keyring-backend test --home "$HOME_DIR"

# 3. Add genesis balance (1,000,000 XPL = 1,000,000,000,000 uxpl)
VAL_ADDR=$(~/xpl-node/xpld keys show validator -a --keyring-backend test --home "$HOME_DIR")
~/xpl-node/xpld genesis add-genesis-account "$VAL_ADDR" 1000000000000uxpl --home "$HOME_DIR"

# 4. Self-bond 500,000 XPL and finalize genesis
~/xpl-node/xpld genesis gentx validator 500000000000uxpl \
  --chain-id "$CHAIN_ID" \
  --moniker "xpl-serv00-1" \
  --ip "127.0.0.1" \
  --commission-rate "0.10" \
  --commission-max-rate "0.20" \
  --commission-max-change-rate "0.01" \
  --min-self-delegation "1" \
  --keyring-backend test \
  --home "$HOME_DIR"

~/xpl-node/xpld genesis collect-gentxs --home "$HOME_DIR"
~/xpl-node/xpld genesis validate --home "$HOME_DIR"

# 5. Configure PebbleDB, loopback-only RPC/API/P2P, zero inflation check, and gas prices
sed -i '' "s|laddr = \"tcp://0.0.0.0:26656\"|laddr = \"tcp://127.0.0.1:${P2P_PORT}\"|g" "$HOME_DIR/config/config.toml"
sed -i '' "s|laddr = \"tcp://127.0.0.1:26657\"|laddr = \"tcp://127.0.0.1:${RPC_PORT}\"|g" "$HOME_DIR/config/config.toml"
sed -i '' "s|pprof_laddr = \"localhost:6060\"|pprof_laddr = \"\"|g" "$HOME_DIR/config/config.toml"
sed -i '' "s|timeout_commit = \"5s\"|timeout_commit = \"2s\"|g" "$HOME_DIR/config/config.toml"

sed -i '' "s|minimum-gas-prices = \".*\"|minimum-gas-prices = \"0.0025uxpl\"|g" "$HOME_DIR/config/app.toml"
sed -i '' "s|app-db-backend = \".*\"|app-db-backend = \"pebbledb\"|g" "$HOME_DIR/config/app.toml"
sed -i '' "s|address = \"tcp://localhost:1317\"|address = \"tcp://127.0.0.1:${API_PORT}\"|g" "$HOME_DIR/config/app.toml"
sed -i '' '/^\[api\]/,/^\[/{s/^enable = false/enable = true/;}' "$HOME_DIR/config/app.toml"
sed -i '' '/^\[grpc\]/,/^\[/{s/^enable = true/enable = false/;}' "$HOME_DIR/config/app.toml"
```

---

## Step 5 — Create the 24/7 auto-restart watchdog (`cron`)

Create `~/xpl-node/watchdog.sh` (replace `<PROXY_PORT>`, `<RPC_PORT>`, `<API_PORT>`, and check `which node` — if Serv00 names it `node20` or `node22`, put that full path in `NODE_BIN`):

```bash
NODE_BIN=$(which node || which node22 || which node20)
echo "Using NODE_BIN=$NODE_BIN"

cat > ~/xpl-node/watchdog.sh <<EOF
#!/bin/sh
export GOMEMLIMIT=380MiB
export GOGC=50

PROXY_PORT=<PROXY_PORT>
RPC_PORT=<RPC_PORT>
API_PORT=<API_PORT>
NODE_BIN="${NODE_BIN}"
DIR="\$HOME/xpl-node"

# Start xpld if not running
if ! pgrep -f "\$DIR/xpld start" >/dev/null 2>&1; then
  nohup "\$DIR/xpld" start --home "\$HOME/.xpld" >> "\$DIR/xpld.log" 2>&1 &
fi

# Start CORS proxy if not running (listens on 0.0.0.0:PROXY_PORT for DevilWEB Proxy)
if ! pgrep -f "local-public-proxy.mjs" >/dev/null 2>&1; then
  HOST=0.0.0.0 PORT="\$PROXY_PORT" \\
  RPC_TARGET="http://127.0.0.1:\$RPC_PORT" \\
  API_TARGET="http://127.0.0.1:\$API_PORT" \\
  nohup "\$NODE_BIN" "\$DIR/local-public-proxy.mjs" >> "\$DIR/proxy.log" 2>&1 &
fi
EOF

chmod +x ~/xpl-node/watchdog.sh
~/xpl-node/watchdog.sh
```

Wait 10 seconds, then verify both services locally on Serv00:
```bash
curl -s http://127.0.0.1:<RPC_PORT>/status | head -c 300; echo
curl -s http://127.0.0.1:<PROXY_PORT>/health; echo
```

Now schedule it to check every minute (survives crashes and reboots!):
```bash
(crontab -l 2>/dev/null; echo "* * * * * \$HOME/xpl-node/watchdog.sh") | crontab -
crontab -l
```

---

## Step 6 — Point `node.xpl.xploreon.space` with free HTTPS

1. In your **domain registrar DNS** (for `xploreon.space`), **leave `xpl` (Vercel) untouched**, and add **1 `A` record**:
   - **Type:** `A`
   - **Host:** `node.xpl`
   - **Value:** `<SERV00_SERVER_IP>`
2. In **DevilWEB panel → WWW Websites → + Add new website** (use **Advanced Settings**):
   - **Domain:** `node.xpl.xploreon.space`
   - **Website type:** `Proxy`
   - **Proxy target:** your Serv00 server + `<PROXY_PORT>` (**HTTP**, *not* HTTPS — otherwise you get `502 Bad Gateway`)
   - Enable **SSL / Let's Encrypt** for `node.xpl.xploreon.space`.

Verify from your Mac (wait a couple minutes for DNS + SSL):
```bash
curl -s https://node.xpl.xploreon.space/health
curl -s https://node.xpl.xploreon.space/rpc/status | head -c 300
```

---

## Step 7 — Connect your live Vercel site (`https://xpl.xploreon.space`)

Go to **Vercel → Project (`xpl-network`) → Settings → Environment Variables**, add these **4 values**, then click **Deployments → Redeploy**:

| Name | Value |
| :--- | :--- |
| `VITE_CHAIN_ID` | `xpl-testnet-preview-1` |
| `VITE_CHAIN_NAME` | `XPL Network Preview (24/7)` |
| `VITE_RPC_URL` | `https://node.xpl.xploreon.space/rpc` |
| `VITE_REST_URL` | `https://node.xpl.xploreon.space/api` |

Once redeployed, **turn off your Mac completely** — anyone in the world can open `https://xpl.xploreon.space` and see live blocks, explore transactions, create wallets, and send test XPL.

---

## Troubleshooting

- **`502 Bad Gateway` on `https://node.xpl.xploreon.space`:** Check `tail -n 40 ~/xpl-node/proxy.log` and `tail -n 40 ~/xpl-node/xpld.log`. Also confirm DevilWEB Proxy is set to **HTTP** (not HTTPS) and matches `<PROXY_PORT>`.
- **`address already in use` in `xpld.log`:** Another user on the shared host is using `P2P_PORT` — change `laddr` in `~/.xpld/config/config.toml` to a different high port (e.g. `37656`) and let `watchdog.sh` restart it.
- **`xpld` keeps restarting (RAM cap hit):** Check `tail -n 40 ~/xpl-node/xpld.log`. Lower `GOMEMLIMIT=320MiB` in `watchdog.sh`.
- **Want to send someone test XPL from your validator wallet?**
  ```bash
  ~/xpl-node/xpld tx bank send validator <RECIPIENT_xpl1_ADDRESS> 10000000uxpl \
    --chain-id xpl-testnet-preview-1 --node tcp://127.0.0.1:<RPC_PORT> \
    --gas auto --gas-adjustment 1.4 --gas-prices 0.0025uxpl \
    --keyring-backend test --home ~/.xpld -y
  ```
  *(That sends `10 XPL`.)*
- **Important reminders:** Before any public commercial release, resolve the `XPL` vs. Plasma ticker conflict, add 3+ independent validator operators, run a 14-day soak test, and obtain an independent third-party security audit.
