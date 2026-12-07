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
alert limits, are listed under [Thresholds](#thresholds).

## Thresholds

These are the Normal / Warning / Critical bands that the dashboards colour by and the alert
rules use. The fan curve in `src/exporter/pcb_config.yaml` uses the
same values as anchors.

| Item | Normal | Warning | Critical |
|---|---|---|---|
| Coolant Temperature - Inlet 1/2 (°C) | 22–40°C | 41–45°C / 18–21°C (ASHRAE dew point path reference required) | >45°C / <18°C |
| Coolant Temperature - Outlet 1/2 (°C) [pg25 managed temp] | ≤60°C | 60–65°C / 18–21°C | >65°C / <18°C |
| Coolant Delta Value 1/2 (°C) | ≤15°C | 15–20°C | >20°C |
| Coolant Level | HIGH | MIDDLE | - |
| Coolant Leakage | NORMAL | - | LEAKED (sustained 20s) |
| Chassis Temperature (°C) | ≤35°C | 35–40°C | >40°C |
| Chassis Humidity (%) | 10–60% | 60–80% | >80% |
| Multi AI Processors - Temperature (°C) | ≤75°C | 75–90°C | >90°C |
| Multi AI Processors - Memory Utilization (%) | 0–100% | - | - |
| Multi AI Processors - Core Utilization (%) | 0–100% | - | - |
| Multi CPUs - Temperature (°C) | ≤85°C | 86–95°C | >95°C |
| Multi CPUs - Core Utilization (%) | 0–100% | - | - |
| Available Memory (%) | ≥20% | 10–19% | <10% |
| Network – Link Status | UP (green) / DOWN (red) | - | - |
| Network - Infiniband NIC chipset temperature (°C) | ≤105°C | 105–115°C | >115°C |
| Server - alive status | Online (green) / Offline (red) | - | - |

### Coolant leak alert

Leak is judged LEAKED and alerted only when the leak threshold is held for 20s:
every sample of `leak_detected` in the last 20s must be 1
(`min_over_time(...leak_detected[20s]) > 0`, `for: 0s`).

### Where the temperature ceilings come from

Each Critical ceiling is the limit of the most heat-sensitive part in that metric's path,
not a round number. The SoCs (AI processor, CPU, NIC) tolerate more than the parts below,
so they are never the binding constraint on the cooling curve.

- **Chassis Temperature >40°C** — the mainboard is the most heat-sensitive part on the air path;
  its non-operating range starts at 40°C.
- **Coolant Outlet >65°C** — the PMP500 pump's allowable coolant temperature is 60–75°C.
  65°C is the conservative end of that band.
- **Coolant Inlet >45°C** — the cold side, well below the pump's allowance.

The low-side bounds (`<18°C`, and the 18–21°C warning band) are a condensation concern,
not a part limit: they need a dew-point reference, which is still outstanding — see the
`ASHRAE dew point path reference required` note on the inlet row.

These ceilings are consumed as the `max_temp` fan-curve anchors in
`src/exporter/pcb_config.yaml` (factory values in `src/exporter/pcb_defaults.yaml`).
Change a value here and those must be revisited with it — `src/exporter/pcb_control.py`
carries the matching rationale in its module docstring.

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
