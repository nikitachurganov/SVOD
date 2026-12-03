#!/usr/bin/env bash
# One-shot setup of the outbound HTTP proxy for OpenRouter (tinyproxy) on a fresh Debian/Ubuntu VPS
# outside Russia. Safe to re-run. Run as root:
#   bash setup-tinyproxy.sh                      # allows the production server 194.58.118.39 only
#   ALLOW_IP=1.2.3.4 PORT=8888 bash setup-tinyproxy.sh
#
# What it does: installs tinyproxy, lets only ALLOW_IP (and localhost, for the self-test) use it,
# permits CONNECT to port 443 only, opens the port in the firewall for ALLOW_IP only, keeps SSH open,
# then checks that OpenRouter answers through the proxy.
set -euo pipefail

ALLOW_IP="${ALLOW_IP:-194.58.118.39}"
PORT="${PORT:-8888}"

[ "$(id -u)" -eq 0 ] || { echo "run as root"; exit 1; }

export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y tinyproxy curl ufw

cat > /etc/tinyproxy/tinyproxy.conf <<EOF
User tinyproxy
Group tinyproxy
Port ${PORT}
Listen 0.0.0.0
Timeout 600
MaxClients 100
PidFile "/run/tinyproxy/tinyproxy.pid"
LogFile "/var/log/tinyproxy/tinyproxy.log"
LogLevel Warning
DisableViaHeader Yes

# Only the SVOD production server (and this host, for the self-test below).
Allow 127.0.0.1
Allow ${ALLOW_IP}

# HTTPS tunnels to port 443 only: OpenRouter and nothing exotic.
ConnectPort 443
EOF

systemctl enable tinyproxy
systemctl restart tinyproxy

# Firewall: keep SSH (on whatever port sshd listens), proxy port only for ALLOW_IP.
SSH_PORT="$(ss -tlnp | awk '/sshd/ {n=split($4,a,":"); print a[n]; exit}')"
SSH_PORT="${SSH_PORT:-22}"
ufw allow "${SSH_PORT}/tcp"
ufw allow from "${ALLOW_IP}" to any port "${PORT}" proto tcp
ufw --force enable
ufw status verbose

echo "--- self-test: OpenRouter through the proxy from this host"
code="$(curl -sS -o /dev/null -w '%{http_code}' -x "http://127.0.0.1:${PORT}" https://openrouter.ai/api/v1/models || true)"
echo "openrouter.ai via proxy: HTTP ${code} (200 is good; 403 means this server's country is blocked too)"
echo "--- listening:"
ss -tlnp | grep ":${PORT} " || echo "NOT LISTENING on ${PORT}"
