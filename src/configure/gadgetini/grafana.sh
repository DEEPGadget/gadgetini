#!/bin/bash
# Install and set up Grafana on gadgetini. Called by install.sh; can also be run alone,
# for example to re-import the dashboards and alert rules after editing them.
#
#   sudo bash src/configure/gadgetini/grafana.sh
#
# Steps
#   1. Grafana from the Grafana APT repository, pinned to the tested version
#   2. admin password (default: deepgadget; override with GRAFANA_ADMIN_PASSWORD)
#   3. HTML panel plugin, light theme and gadgetini branding (grafana-config.sh)
#   4. Prometheus data source
#   5. dg5W and dg5R dashboards
#   6. alert rules
set -euo pipefail

REPO=/home/gadgetini/gadgetini
GRAFANA_DIR="$REPO/src/gui/grafana"
# The branding patch and the dashboards are tested with this version; it is held.
GRAFANA_VERSION="${GRAFANA_VERSION:-11.2.2}"
ADMIN_PASSWORD="${GRAFANA_ADMIN_PASSWORD:-deepgadget}"
API=http://localhost:3000

step() { echo; echo "=== Grafana: $* ==="; }
[[ $EUID -eq 0 ]] || { echo "ERROR: run with sudo" >&2; exit 1; }

api() {   # api METHOD PATH [JSON]
    curl -fsS -u "admin:$ADMIN_PASSWORD" -H "Content-Type: application/json" -X "$1" "$API$2" \
        ${3:+--data-binary "$3"}
}

wait_for_grafana() {
    for _ in $(seq 60); do
        curl -fsS "$API/api/health" >/dev/null 2>&1 && return 0
        sleep 2
    done
    echo "ERROR: Grafana did not come up on $API" >&2
    exit 1
}

# ── 1. package ────────────────────────────────────────────────────────────
step "1. package $GRAFANA_VERSION"
if [[ ! -f /etc/apt/sources.list.d/grafana.list ]]; then
    apt-get install -y apt-transport-https gnupg curl
    mkdir -p /etc/apt/keyrings
    curl -fsSL https://apt.grafana.com/gpg.key | gpg --dearmor --yes -o /etc/apt/keyrings/grafana.gpg
    echo "deb [signed-by=/etc/apt/keyrings/grafana.gpg] https://apt.grafana.com stable main" \
        > /etc/apt/sources.list.d/grafana.list
    apt-get update
fi
if [[ "$(dpkg-query -W -f='${Version}' grafana 2>/dev/null)" != "$GRAFANA_VERSION" ]]; then
    apt-mark unhold grafana >/dev/null 2>&1 || true
    apt-get install -y --allow-downgrades "grafana=$GRAFANA_VERSION"
fi
apt-mark hold grafana >/dev/null
systemctl daemon-reload
systemctl enable grafana-server

# ── 2. admin password ─────────────────────────────────────────────────────
step "2. admin password"
systemctl restart grafana-server
wait_for_grafana
runuser -u grafana -- grafana-cli --homepath /usr/share/grafana --config /etc/grafana/grafana.ini \
    admin reset-admin-password "$ADMIN_PASSWORD" >/dev/null
echo "  admin password set"

# ── 3. plugin, theme, branding ────────────────────────────────────────────
step "3. plugin and branding"
bash "$GRAFANA_DIR/common/grafana-config.sh"
systemctl restart grafana-server
wait_for_grafana

# ── 4. data source ────────────────────────────────────────────────────────
step "4. Prometheus data source"
if api GET /api/datasources | grep -q '"type":"prometheus"'; then
    echo "  already present"
else
    api POST /api/datasources '{"name":"prometheus","type":"prometheus","access":"proxy",
        "url":"http://localhost:9090","isDefault":true,"jsonData":{"httpMethod":"POST"}}' >/dev/null
    echo "  added http://localhost:9090"
fi

# ── 5. dashboards ─────────────────────────────────────────────────────────
step "5. dashboards"
for model in dg5W dg5R; do
    python3 -c 'import json,sys; d=json.load(open(sys.argv[1], encoding="utf-8")); d["id"]=None
print(json.dumps({"dashboard": d, "overwrite": True}))' "$GRAFANA_DIR/$model/${model}_dashboard.json" \
        | api POST /api/dashboards/db @- >/dev/null
    echo "  $model dashboard (UID $model-dashboard-v1)"
done

# ── 6. alert rules ────────────────────────────────────────────────────────
step "6. alert rules"
python3 "$GRAFANA_DIR/common/import_alerts.py" --password "$ADMIN_PASSWORD"

echo
echo "Grafana is ready on :3000 (admin / the password above). Set the email server in the Web UI."
