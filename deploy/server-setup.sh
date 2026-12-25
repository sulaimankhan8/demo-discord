#!/usr/bin/env bash
# Prepares a fresh AlmaLinux 9 server: Docker, Nginx, Certbot, firewall, swap and a deploy user.
# Run once as root:  bash server-setup.sh
# Safe to run again: finished steps are skipped.
set -euo pipefail

[ "$(id -u)" = 0 ] || { echo "Run this as root."; exit 1; }
. /etc/os-release
[ "${PLATFORM_ID:-}" = "platform:el9" ] || { echo "This script is for AlmaLinux 9, not ${PRETTY_NAME:-this system}."; exit 1; }

echo "== Updates and packages"
dnf -y upgrade
dnf -y install dnf-plugins-core epel-release
dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
dnf -y install docker-ce docker-ce-cli containerd.io docker-compose-plugin \
  nginx certbot python3-certbot-nginx firewalld policycoreutils-python-utils
systemctl enable --now docker nginx firewalld certbot-renew.timer

echo "== Swap (2 GB)"
if ! swapon --show | grep -q .; then
  dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== Firewall"
SSH_PORT=$(sshd -T | awk '$1 == "port" { print $2; exit }')
firewall-cmd --permanent --add-port="${SSH_PORT}/tcp"
firewall-cmd --permanent --add-service=http --add-service=https
firewall-cmd --permanent --add-port=44444-44445/udp --add-port=44444-44445/tcp
firewall-cmd --reload

echo "== Let Nginx reach the apps (SELinux)"
if [ "$(getenforce)" != Disabled ]; then setsebool -P httpd_can_network_connect 1; fi

echo "== Deploy user"
id deploy >/dev/null 2>&1 || useradd -m deploy
usermod -aG docker deploy
install -d -o deploy -g deploy -m 750 /opt/apps /opt/apps/demo-discord
install -d -o deploy -g deploy -m 700 /home/deploy/.ssh

echo "Done. Next: step 3, point 3, in docs/16_DEPLOYMENT_GUIDE.md"
