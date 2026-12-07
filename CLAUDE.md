# CLAUDE.md

Guidance for AI coding agents (Claude Code and similar) working in this repository.
Read [README.md](README.md) for the architecture, the README in each `src/` folder for
component details, and [docs/](docs/README.md) for the index of all documents. This file lists only what is easy to get wrong.

## Layout

| Path | What |
|---|---|
| `src/exporter/` | `data_crawler.py` (gadgetini collector + fan curve), `data_crawler_host.py` (host collector), `sensor_exporter.py` (Prometheus :9003), PCB driver/control, `test/` fake-data scenarios |
| `src/display/` | TFT display: viewers, per-model profiles, `config.ini` |
| `src/gui/gadgetini-web/` | Next.js 15 settings UI (:3001): fan curve, control mode, PWM, display screens, email alerts |
| `src/gui/grafana/` | Grafana dashboards and alert rules per model. `<model>_dashboard_dev/build.py` splits and rebuilds the HTML panels |
| `src/configure/` | `gadgetini/install.sh` (+ `grafana.sh`) and `host/install.sh`, their systemd units, nginx config |
| `docs/` | Document index, Redis keys, thresholds. All diagrams are in `docs/images/` |
| `src/exporter/legacy/`, `src/gui/gadgetini-cluster/` | Old or experimental code. Not installed by the README |

## Rules that are easy to break

- **Hardcoded paths.** Units and scripts assume `/home/gadgetini/gadgetini`. Do not move files without updating `src/configure/` (units and both `install.sh`).
- **One key set for both backends.** The control board (PCB) and the legacy ADS1256 board write the same Redis keys, listed in `src/exporter/redis_keys.py` and [docs/redis-keys.md](docs/redis-keys.md). Update both when you add a key.
- **Absent key = no data.** Never write 0 or a placeholder for a missing reading. Delete the key or let its TTL expire.
- **Duty floors.** The auto fan curve never goes below a source's `min_duty`. Manual pump duty is clamped to the pump range, and 0 means off. Keep these guards in `pcb_control.py`.
- **Thresholds live in one place.** [docs/thresholds.md](docs/thresholds.md), the fan-curve anchors in `pcb_config.yaml` / `pcb_defaults.yaml`, and the Grafana alert JSON must agree.
- **The model comes from `src/display/config.ini`** (`[PRODUCT] name`). The collector, exporter, display, nginx and Grafana labels all read it. Use the exact casing `dg5W` / `dg5R`.
- **No secrets in the repo.** Do not commit credentials, `.claude/` settings or `.env` files.

## Commands

```bash
# Web UI
cd src/gui/gadgetini-web && npm run dev      # :3001; also: npm run build / start / lint

# Run components by hand (stop the matching service first)
python3 src/exporter/data_crawler.py
python3 src/exporter/sensor_exporter.py
cd src/display && python3 display_main.py

# Fake sensor data for UI work
python3 src/exporter/test/run_normal.py      # run_warning.py / run_critical.py

# Logs
sudo journalctl -u data_crawler -u sensor_exporter -u display_pannel -u gadgetini_ui -f
```

There is no automated test suite. At minimum, run `python3 -m py_compile` on the Python
files you changed and `npm run lint` in the web UI.

## Releasing

The version string appears in three places. Bump all of them together, add a
`CHANGELOG.md` entry, and tag `vX.Y.Z`:

- `src/display/config.ini`: `[PRODUCT] version` (shown on the TFT footer)
- `src/gui/gadgetini-web/package.json` and the root entries of `package-lock.json`
- `src/gui/gadgetini-web/app/page.js` (version label in the UI header)
