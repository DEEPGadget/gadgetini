#!/bin/bash
# Install the host side of gadgetini on the server (Ubuntu, or Rocky/RHEL with dnf).
#
#   sudo bash src/configure/host/install.sh
#
# Run from a checkout of this repository on the server. Safe to run again.
#
# Steps
#   1. tools the host collector calls (lm-sensors, ipmitool, sg3-utils) and Python venv
#   2. data_crawler_host.py in /opt/gadgetini
#   3. USB network: fd12:3456:789a:1::1/64 on the gadgetini USB NIC
#   4. systemd units (+ mlnx_interface_mgr@ template on hosts with a Mellanox NIC)
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
PREFIX=/opt/gadgetini

USB_ADDR="fd12:3456:789a:1::1"
USB_CON="usb-gadget-host"
USB_IF="enxfef11ad36eb7"     # from the fixed host MAC set on gadgetini (cmdline.txt)

UNITS=(data_crawler gadgetini_net_up)
command -v nvidia-smi >/dev/null && UNITS+=(nvidia-pm)

step() { echo; echo "=== $* ==="; }
[[ $EUID -eq 0 ]] || { echo "ERROR: run with sudo" >&2; exit 1; }

# ── 1. packages ───────────────────────────────────────────────────────────
step "1. Packages"
if command -v apt-get >/dev/null; then
    apt-get install -y python3-venv lm-sensors ipmitool sg3-utils pciutils
elif command -v dnf >/dev/null; then
    dnf install -y python3 lm_sensors ipmitool sg3_utils pciutils
else
    echo "  unknown package manager: install python3-venv, lm-sensors, ipmitool, sg3-utils by hand"
fi

# ── 2. collector ──────────────────────────────────────────────────────────
step "2. Host collector in $PREFIX"
mkdir -p "$PREFIX"
[[ -x $PREFIX/venv/bin/python ]] || python3 -m venv "$PREFIX/venv"
"$PREFIX/venv/bin/python" -m pip install --quiet --upgrade pip redis
cp -f "$REPO/src/exporter/data_crawler_host.py" "$PREFIX/"
echo "  $PREFIX/data_crawler_host.py"

# ── 3. USB network ────────────────────────────────────────────────────────
step "3. USB network ($USB_ADDR)"
# gadgetini_net_up.service sets the address whenever the USB NIC appears, with or without
# NetworkManager. Where NetworkManager runs, also give it a profile so it does not
# take the interface over with DHCP.
if command -v nmcli >/dev/null && systemctl is-active --quiet NetworkManager; then
    ifname=$USB_IF
    ip link show "$USB_IF" >/dev/null 2>&1 || { ip link show usb0 >/dev/null 2>&1 && ifname=usb0; }
    nmcli connection delete "$USB_CON" >/dev/null 2>&1 || true
    nmcli connection add type ethernet ifname "$ifname" con-name "$USB_CON" \
        ipv6.method manual ipv6.addresses "$USB_ADDR/64" ipv6.route-metric 700 \
        connection.autoconnect yes >/dev/null
    nmcli connection up "$USB_CON" >/dev/null 2>&1 || true
    echo "  NetworkManager profile $USB_CON on $ifname"
else
    echo "  no NetworkManager: gadgetini_net_up.service sets the address"
fi

# ── 4. systemd units ──────────────────────────────────────────────────────
step "4. systemd units: ${UNITS[*]}"
for u in "${UNITS[@]}"; do
    cp -f "$HERE/systemd/$u.service" /etc/systemd/system/
done
# NVIDIA (Mellanox) NIC, PCI vendor 15b3: interface manager template. It has no [Install]
# section; the NIC driver's udev rule starts one instance per interface.
if lspci -d 15b3: 2>/dev/null | grep -q .; then
    cp -f "$HERE/systemd/mlnx_interface_mgr@.service" /etc/systemd/system/
    echo "  Mellanox NIC found: mlnx_interface_mgr@.service copied"
fi
systemctl daemon-reload
for u in "${UNITS[@]}"; do
    systemctl enable "$u.service"
    # gadgetini_net_up waits for the USB NIC; starting it without the NIC would block.
    if [[ $u != gadgetini_net_up ]] || ip link show "$USB_IF" >/dev/null 2>&1; then
        systemctl restart "$u.service"
    fi
done
systemctl --no-pager --lines=0 status "${UNITS[@]/%/.service}" || true

echo
echo "Done. Check on gadgetini: redis-cli get host_stat   (1 = host data arriving)"
