#!/usr/bin/env bash
set -euo pipefail

# Hardened Ubuntu 24.04 LTS bootstrap template for an XPL Network VALIDATOR node.
# Review thoroughly before running as root on a dedicated server.
# NEVER run public RPC/REST/faucet on the same server as validator signing keys.

XPL_USER="xpl"
ROLE="${1:-validator}" # validator | sentry

if [[ "${ROLE}" != "validator" && "${ROLE}" != "sentry" ]]; then
  echo "Usage: $0 [validator|sentry]" >&2
  exit 1
fi

echo "==> Installing base dependencies"
apt-get update -y
apt-get install -y --no-install-recommends ca-certificates curl jq ufw fail2ban unattended-upgrades logrotate

echo "==> Creating dedicated unprivileged user (${XPL_USER})"
id -u "${XPL_USER}" >/dev/null 2>&1 || useradd --system --create-home --shell /bin/bash "${XPL_USER}"

echo "==> Hardening SSH (key-only, disable root password login)"
cat >/etc/ssh/sshd_config.d/99-xpl-hardening.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
X11Forwarding no
MaxAuthTries 3
EOF
systemctl reload ssh || true

echo "==> Configuring UFW firewall (role=${ROLE})"
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow OpenSSH
if [[ "${ROLE}" == "sentry" ]]; then
  ufw allow 26656/tcp comment "XPL CometBFT P2P"
else
  echo "    Validator mode: P2P 26656 is NOT opened globally — restrict to sentry node IPs manually:"
  echo "    Example: ufw allow from <SENTRY_IP> to any port 26656 proto tcp"
fi
ufw --force enable

echo "==> Enabling unattended security upgrades"
dpkg-reconfigure -f noninteractive unattended-upgrades || true

echo "==> Done! Next steps:"
echo "    1. Install verified xpld binary into /usr/local/bin/xpld (check SHA256SUMS)."
echo "    2. Install deploy/infra/xpld.service and deploy/infra/logrotate-xpl."
echo "    3. For validators: consider TMKMS/HSM remote signing instead of plaintext priv_validator_key.json."
