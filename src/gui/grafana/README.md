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

One set of Normal / Warning / Critical bands is used everywhere: the colours of the HTML panels,
the threshold lines of the history graphs, and the alert rules (the **Alert** column; every alert
fires at the Critical band, except coolant level). The fan curve in `src/exporter/pcb_config.yaml` uses the same values
as anchors. Change a value in all of them together.

| Item | Normal | Warning | Critical | Alert |
|---|---|---|---|---|
| Coolant inlet 1/2 temperature | 22–40°C | 40–45°C / 18–22°C (dew point reference still required) | >45°C / <18°C | >45°C |
| Coolant outlet 1/2 temperature | ≤60°C | 60–65°C / 18–22°C | >65°C / <18°C | >65°C |
| Coolant ΔT 1/2 | ≤15°C | 15–20°C | >20°C | >20°C |
| Coolant level | HIGH | MIDDLE | – | MIDDLE |
| Coolant leak | NORMAL | – | LEAKED | LEAKED for 20 s |
| Coolant flow (estimated, dg5R) | ≥5 L/min | 3–5 L/min | <3 L/min | – |
| Fan speed (dg5R) | ≥300 RPM | <300 RPM | – | – |
| Chassis temperature | ≤35°C | 35–40°C | >40°C | >40°C |
| Chassis humidity | 10–60% | 60–80% | >80% / <10% | >80% / <10% |
| AI processor temperature | ≤75°C | 75–90°C | >90°C | >90°C |
| AI processor power (graph) | <600 W | 600–700 W | ≥700 W | – |
| CPU temperature | ≤85°C | 85–95°C | >95°C | >95°C |
| CPU power (graph) | <250 W | 250–300 W | ≥300 W | – |
| Available memory | ≥20% | 10–20% | <10% | <10% |
| NVMe temperature (graph) | <60°C | 60–75°C | ≥75°C | – |
| InfiniBand NIC chip temperature | ≤105°C | 105–115°C | >115°C | >115°C |
| Network link, server alive | UP / Online (green) | – | DOWN / Offline (red) | – |

Utilisation values (AI processor memory and core, CPU core) are shown without bands.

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
dew point note on the inlet row.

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

The HTML panels are stored inside the dashboard JSON. Each model has its own copy and its own
`build.py`, so edit both models when a change applies to both:

| Model | Folder |
|---|---|
| dg5W | `dg5W/dg5W_dashboard_dev/` |
| dg5R | `dg5R/dg5R_dashboard_dev/` |

```bash
cd src/gui/grafana/<model>/<model>_dashboard_dev
python3 build.py extract    # <model>_dashboard.json → panels/<nn>_<name>/{html.html,style.css,onInit.js,onRender.js}
# edit the files
python3 build.py build      # files → <model>_dashboard.json
```

The panel files are kept in the repository, so `extract` is needed only after the dashboard was
changed in Grafana and exported. To load the result into Grafana, run
`sudo bash src/configure/gadgetini/grafana.sh`; it overwrites both dashboards.
