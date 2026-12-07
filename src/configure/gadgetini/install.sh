#!/bin/bash
# Install gadgetini on the controller board.
#
#   sudo bash src/configure/gadgetini/install.sh [dg5W|dg5R]
#
# Run from the checkout at /home/gadgetini/gadgetini. Safe to run again: every step checks
# what is already in place. Reboot afterwards if it says the boot configuration changed.
#
# Steps
#   1. system packages and Python dependencies
#   2. boot configuration: SPI1, UART for RS485, I2C, USB gadget Ethernet
#   3. USB network: usb0 = fd12:3456:789a:1::2/64
#   4. Redis: also listen on the USB address (only loopback and the USB link)
#   5. Web UI build and nginx
#   6. Prometheus scrape job for the exporter
#   7. Grafana, dashboards and alert rules (grafana.sh)
#   8. server model in src/display/config.ini (optional argument)
#   9. systemd units
set -euo pipefail

REPO=/home/gadgetini/gadgetini
USER_NAME=gadgetini
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

USB_ADDR="fd12:3456:789a:1::2"
USB_CON="usb-gadget-gadgetini"
GADGET_DEV_MAC="fe:f1:1a:d3:6e:b6"     # gadgetini side of the USB link
GADGET_HOST_MAC="fe:f1:1a:d3:6e:b7"    # host side; the host NIC becomes enxfef11ad36eb7

UNITS=(data_crawler sensor_exporter gadgetini_ui display_logo display_pannel usb-gadget-up)

MODEL="${1:-}"
REBOOT_NEEDED=0

step() { echo; echo "=== $* ==="; }
die()  { echo "ERROR: $*" >&2; exit 1; }

[[ $EUID -eq 0 ]] || die "run with sudo"
[[ "$(cd "$HERE/../../.." && pwd)" == "$REPO" ]] || die "the checkout must be at $REPO"
id "$USER_NAME" >/dev/null 2>&1 || die "user $USER_NAME does not exist"
if [[ -n "$MODEL" && "$MODEL" != "dg5W" && "$MODEL" != "dg5R" ]]; then
    die "model must be dg5W or dg5R"
fi

# ── 1. packages ───────────────────────────────────────────────────────────
step "1. Packages"
apt-get update
apt-get install -y redis-server nginx libnginx-mod-http-lua prometheus \
    nodejs npm python3-pip network-manager
pip3 install --break-system-packages \
    -r "$REPO/src/exporter/requirements.txt" -r "$REPO/src/display/requirements.txt"

# ── 2. boot configuration ─────────────────────────────────────────────────
step "2. Boot configuration"
BOOT=/boot/firmware
[[ -d $BOOT ]] || BOOT=/boot
CONFIG_TXT=$BOOT/config.txt
CMDLINE_TXT=$BOOT/cmdline.txt

# config.txt: add what is missing, keep everything else. A trailing [all] block
# applies to every board, whatever section the file ends in.
NEEDED=(dtparam=i2c_arm=on dtparam=spi=on dtoverlay=spi1-1cs enable_uart=1
        dtoverlay=disable-bt dtoverlay=dwc2)
MISSING=()
for line in "${NEEDED[@]}"; do
    grep -qxF "$line" "$CONFIG_TXT" || MISSING+=("$line")
done
if (( ${#MISSING[@]} )); then
    cp "$CONFIG_TXT" "$CONFIG_TXT.bak"
    { echo; echo "[all]"; echo "# added by gadgetini install.sh"; printf '%s\n' "${MISSING[@]}"; } >> "$CONFIG_TXT"
    echo "  config.txt: added ${MISSING[*]} (backup: config.txt.bak)"
    REBOOT_NEEDED=1
else
    echo "  config.txt: already set"
fi

# cmdline.txt (one line): load the USB gadget Ethernet driver with fixed MACs, so the
# host always sees the same interface name.
if ! grep -q "g_ether.dev_addr=" "$CMDLINE_TXT"; then
    cp "$CMDLINE_TXT" "$CMDLINE_TXT.bak"
    sed -i "1 s/\$/ modules-load=dwc2,g_ether g_ether.dev_addr=$GADGET_DEV_MAC g_ether.host_addr=$GADGET_HOST_MAC/" \
        "$CMDLINE_TXT"
    echo "  cmdline.txt: added the USB gadget modules (backup: cmdline.txt.bak)"
    REBOOT_NEEDED=1
else
    echo "  cmdline.txt: already set"
fi

# The UART is the RS485 link to the control board: no kernel console and no login on it.
if grep -qE "(^| )console=serial0,[0-9]+" "$CMDLINE_TXT"; then
    [[ -f $CMDLINE_TXT.bak ]] || cp "$CMDLINE_TXT" "$CMDLINE_TXT.bak"
    sed -i -E "1 s/(^| )console=serial0,[0-9]+//" "$CMDLINE_TXT"
    echo "  cmdline.txt: removed the serial console"
    REBOOT_NEEDED=1
fi
systemctl mask --quiet serial-getty@ttyAMA0.service
echo "  serial-getty@ttyAMA0: masked"

# ── 3. USB network ────────────────────────────────────────────────────────
step "3. USB network (usb0 = $USB_ADDR)"
nmcli connection delete "$USB_CON" >/dev/null 2>&1 || true
nmcli connection add type ethernet ifname usb0 con-name "$USB_CON" \
    ipv6.method manual ipv6.addresses "$USB_ADDR/64" ipv6.route-metric 700 \
    connection.autoconnect yes >/dev/null
nmcli connection up "$USB_CON" ifname usb0 >/dev/null 2>&1 \
    && echo "  usb0 is up" || echo "  usb0 is not present yet; it comes up after the reboot"

# ── 4. Redis ──────────────────────────────────────────────────────────────
step "4. Redis"
REDIS_CONF=/etc/redis/redis.conf
# Listen only on loopback and the USB link address. fd12:3456:789a:1::/64 exists only on
# the USB cable between gadgetini and its host, so nothing else can reach Redis. Redis has
# no password, so protected mode would refuse the host; it is turned off, and the bind
# line is what limits access.
sed -i -E '/^(bind|protected-mode)[[:space:]]/d; /^# gadgetini: USB link$/d' "$REDIS_CONF"
printf '%s\n' "# gadgetini: USB link" "bind 127.0.0.1 -::1 $USB_ADDR" "protected-mode no" >> "$REDIS_CONF"
echo "  $(grep '^bind ' "$REDIS_CONF")"
# Redis starts before usb0 has its address; allow binding to it anyway.
cat > /etc/sysctl.d/99-gadgetini.conf <<'EOF'
net.ipv6.ip_nonlocal_bind=1
EOF
sysctl --quiet -p /etc/sysctl.d/99-gadgetini.conf
systemctl restart redis-server

# ── 5. Web UI and nginx ───────────────────────────────────────────────────
step "5. Web UI and nginx"
sudo -u "$USER_NAME" -H bash -c "cd '$REPO/src/gui/gadgetini-web' && npm ci && npm run build"
cp "$HERE/nginx.conf" /etc/nginx/sites-available/default
ln -sf /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default
nginx -t
systemctl reload nginx

# ── 6. Prometheus ─────────────────────────────────────────────────────────
step "6. Prometheus"
PROM=/etc/prometheus/prometheus.yml
if grep -q "localhost:9003" "$PROM"; then
    echo "  scrape job for :9003 already present"
else
    cp "$PROM" "$PROM.bak"
    # scrape_configs is the last section of the Debian default file.
    cat >> "$PROM" <<'EOF'

  - job_name: sensor-exporter-0
    static_configs:
      - targets: ['localhost:9003']
EOF
    if ! promtool check config "$PROM" >/dev/null; then
        mv "$PROM.bak" "$PROM"
        die "could not add the scrape job to $PROM; add it by hand (see src/configure/README.md)"
    fi
    echo "  added scrape job sensor-exporter-0 (backup: prometheus.yml.bak)"
fi
systemctl restart prometheus

# ── 7. Grafana ────────────────────────────────────────────────────────────
step "7. Grafana"
bash "$HERE/grafana.sh"

# ── 8. server model ───────────────────────────────────────────────────────
INI="$REPO/src/display/config.ini"
if [[ -n "$MODEL" ]]; then
    step "8. Server model"
    sed -i -E "s|^name[[:space:]]*=.*|name=$MODEL|" "$INI"
    echo "  $INI: name=$MODEL"
fi

# ── 8. systemd units ──────────────────────────────────────────────────────
step "9. systemd units"
for u in "${UNITS[@]}"; do
    cp "$HERE/systemd/$u.service" /etc/systemd/system/
done
systemctl daemon-reload
systemctl enable redis-server nginx prometheus "${UNITS[@]/%/.service}"
if (( REBOOT_NEEDED )); then
    echo "  enabled; they start after the reboot"
else
    systemctl restart "${UNITS[@]/%/.service}"
    echo "  enabled and started"
fi

# ── done ──────────────────────────────────────────────────────────────────
echo
echo "Done. Model: $(grep -m1 '^name' "$INI")"
(( REBOOT_NEEDED )) && echo "The boot configuration changed: reboot now (sudo reboot)."
exit 0
