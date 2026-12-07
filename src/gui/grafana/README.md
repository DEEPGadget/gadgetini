# Grafana dashboards and alerts

Grafana (`grafana-server.service`, `:3000`) shows the dashboard and evaluates the alert rules.
Its data comes from Prometheus, which scrapes the exporter on `:9003`. The browser opens it through
nginx at `http://<gadgetini-ip>/dashboard`, which redirects to the dashboard of the model set in
`src/display/config.ini` (kiosk mode, 10 s refresh).

![Grafana components](../../../docs/images/grafana.svg)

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

[`src/configure/gadgetini/grafana.sh`](../../configure/gadgetini/grafana.sh) does the whole setup,
and `install.sh` calls it:

```bash
sudo bash src/configure/gadgetini/grafana.sh
```

1. Installs Grafana 11.2.2 from the Grafana APT repository and holds the package. The branding
   patch and the dashboards are tested with this version (`GRAFANA_VERSION` overrides it).
2. Sets the `admin` password to `deepgadget` (`GRAFANA_ADMIN_PASSWORD` overrides it).
3. Runs `common/grafana-config.sh`: HTML panel plugin, light theme, gadgetini branding.
4. Adds the Prometheus data source `http://localhost:9090` if there is none.
5. Imports both dashboards, keeping their UIDs (the `/dashboard` redirect needs them).
6. Imports the alert rules with `common/import_alerts.py`.

Run it again after editing a dashboard or alert file; it overwrites them. Then set the email server
in the Web UI (**Email alerts**), which writes the `[smtp]` section of `/etc/grafana/grafana.ini`.

`import_alerts.py` can also be run alone. File paths are relative to `src/gui/grafana/`; without
arguments it imports both models. The password comes from `--password`, `GRAFANA_PASSWORD` or a
prompt; on a 403 error use `--token`. The data source UID in the file is replaced with the local
Prometheus one, and `--delete` clears the alert folder first.

`grafana-config.sh` edits Grafana's bundled frontend files; see the Grafana note in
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
