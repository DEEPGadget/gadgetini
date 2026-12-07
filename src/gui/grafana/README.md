# Grafana dashboards and alerts

Grafana (`grafana-server.service`, `:3000`) shows the dashboard and evaluates the alert rules.
Its data comes from Prometheus, which scrapes the exporter on `:9003`. The browser opens it through
nginx at `http://<gadgetini-ip>/dashboard`, which redirects to the dashboard of the model set in
`src/display/config.ini` (kiosk mode, 10 s refresh).

![Grafana components](images/grafana.svg)

## Files

| Path | Contents |
|---|---|
| `<model>/<model>_dashboard.json` | Dashboard. UID `<model>-dashboard-v1`, which the nginx redirect uses |
| `<model>/<model>_alert.json` | Alert rules, grouped as cooling, environment, compute and IB NIC, evaluated every minute |
| `<model>/<model>_dashboard_dev/` | The HTML panels of the dashboard split into files, and `build.py` |
| `common/import_alerts.py` | Loads the alert rules through the Grafana HTTP API |
| `common/grafana-config.sh` | Replaces Grafana branding with gadgetini's and installs the HTML panel plugin |

`<model>` is `dg5W` or `dg5R`.

### Dashboard

| Row | Panels |
|---|---|
| System Summary | Server Overview (HTML), Active Alerts |
| Detailed | Cooling Health, Network Health, Compute Health (HTML) |
| History | Coolant inlet temperature, chassis temperature and humidity, memory, AI processor temperature and power, CPU temperature and power, NVMe temperature |

The HTML panels use the `gapit-htmlgraphics-panel` plugin. The thresholds they colour by, and the
alert limits, are listed in [docs/thresholds.md](../../../docs/thresholds.md).

## Setup

Run these on gadgetini after Grafana is installed. Prometheus and its scrape job for the exporter
are set up by [`src/configure/gadgetini/install.sh`](../../configure/README.md#1-gadgetini).

1. Install the HTML panel plugin:

   ```bash
   sudo grafana-cli plugins install gapit-htmlgraphics-panel
   sudo systemctl restart grafana-server
   ```

2. Add a Prometheus data source pointing at `http://localhost:9090`.
3. Import `<model>/<model>_dashboard.json` with **Dashboards → New → Import**. Keep its UID, or
   the `/dashboard` redirect will not find it.
4. Import the alert rules:

   ```bash
   python3 src/gui/grafana/common/import_alerts.py dg5W/dg5W_alert.json   # prompts for the admin password
   ```

   File paths are relative to `src/gui/grafana/`. The password can also come from `--password` or
   `GRAFANA_PASSWORD`; on a 403 error use `--token` with a service account token. The data source
   UID in the file is replaced with the local Prometheus one. Re-running updates the existing
   rules; `--delete` clears the alert folder first.
5. Set the email server in the Web UI (**Email alerts**). It writes the `[smtp]` section of
   `/etc/grafana/grafana.ini` and restarts Grafana.
6. Optional: `bash src/gui/grafana/common/grafana-config.sh` applies the gadgetini branding. It edits
   Grafana's bundled frontend files, so run it again after a Grafana upgrade. See the Grafana note in
   [THIRD_PARTY_NOTICES.md](../../../THIRD_PARTY_NOTICES.md).

## Editing the HTML panels

The HTML panels are stored inside the dashboard JSON. To edit them as normal files:

```bash
cd src/gui/grafana/dg5W/dg5W_dashboard_dev
python3 build.py extract    # dashboard JSON → panels/<nn>_<name>/{html.html,style.css,onInit.js,onRender.js}
# edit the files
python3 build.py build      # files → dashboard JSON
```

Then import the JSON again, or paste it into the dashboard's JSON model.
