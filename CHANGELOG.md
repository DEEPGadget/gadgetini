# Changelog

All notable changes to gadgetini are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Security

- Web UI: the IP route now runs `nmcli` without a shell and validates the address,
  gateway, DNS and netmask. Before, a crafted value ran as root.
- Web UI: the cluster ping route is removed. It built a shell command from request
  data, which allowed root command injection.
- Web UI: `config.ini` is written through one helper. Values with line breaks or
  other control characters are rejected, so a request cannot add or change other
  keys. The file is replaced atomically.

### Added

- Web UI: `GET /api/system/status[?part=usb,net,pcb,host,service]` reports the USB
  link, network (eth0, wlan0), PCB state, host data and the state of the nine
  gadgetini services.
- Web UI: `GET /api/system/status/service/<name>` returns one service's state and
  its last 20 journal lines.
- Web UI: `npm test` runs the unit tests of the API helpers (`node --test`).

### Changed

- Web UI: display-config, PWM and fan-curve requests accept partial updates. Only
  the keys, channels or sources that are sent change. The existing GUI request
  formats still work.
- Web UI: the PWM and fan curve API duty is now a percent (0-100 integer, one
  decimal in responses, `null` when unknown) instead of 0-1000. This breaks API
  clients that send 0-1000. A value above 100 is rejected with 400. Values of
  0-100 are accepted but now mean a different duty: 50 used to mean 5% and now
  means 50%. Clients that send 0-1000 must be updated. Fan curve temperatures
  and duties must be JSON integers, and a fan curve source may send any subset of
  its four fields. The settings page uses percent and integer-only inputs. Stored
  values (Redis, `pcb_config.yaml`) stay 0-1000.
- Web UI: values are checked strictly. Rotation time is 1-300, device counts are
  integers 0-32, PWM duty is an integer 0-100 (percent), fan curve temperatures are 0-100,
  and the server model must be exactly `dg5W` or `dg5R`. Strings such as `"50abc"`
  or `"7.5"` and booleans are rejected with 400 for numeric fields.
- Web UI: switching to manual mode returns 409 when the PCB is not connected
  (`comm_status` is not `ok`).
- Web UI: changing the server model or the GPU / NPU / CPU count restarts
  `data_crawler` and `sensor_exporter`. The response lists them in `restarted`.
- Web UI: fan curve Reset still replaces the whole source list with the defaults.

### Removed

- Web UI: the cluster view and its API routes.
- Web UI: the unused `better-sqlite3`, `mysql2` and `ssh2` dependencies.
- Web UI: the `hardware-count` API call.

## [1.0.0] - 2026-12-04

First stable release.

### Supported hardware

- DeepGadget **dg5W** (NVIDIA GPU) and **dg5R** (FuriosaAI RNGD NPU) servers
- PCB control board over RS485 Modbus RTU (board Rev_C), and the legacy
  ADS1256 sensor board. The backend is auto-detected at startup.
- ARM-based gadgetini controller (arm64) on a Debian 12 (bookworm)-based OS

### Features

- **Single sensor collector** (`data_crawler.py`): coolant inlet/outlet temperatures
  and ΔT, leak, level, estimated flow, chassis air temperature and humidity.
  The collector keeps running while the PCB is unreachable.
- **Cooling control**: temperature-based fan curve over coolant, chassis and
  PCIe-switch sources (the highest requested duty wins), manual PWM mode, and live
  reload of `pcb_config.yaml`.
- **Host telemetry over USB network**: CPU temperature, power and usage, memory,
  NVIDIA GPU, FuriosaAI NPU, NIC link state, InfiniBand NIC temperature, NVMe and
  Broadcom PEX89000 PCIe switch temperatures.
- **TFT display**: per-model JSON profiles, rotating viewers, 24 h history graphs,
  full-screen leak warning, terminal configuration tool (`gadgetini_manager.py`).
- **Web settings UI** (Next.js, `:3001`): fan curve, control mode, manual PWM, display
  screens, Grafana email-alert (SMTP) settings, IP address. English and Korean.
- **Monitoring**: Prometheus exporter (`:9003`), Grafana dashboards and alert rules
  for dg5W and dg5R, and nginx routes `/` → UI and `/dashboard` → Grafana.

### Changed for the release

- License set to **LGPL-3.0-or-later**. Added `THIRD_PARTY_NOTICES.md` and the font
  license (`src/display/fonts/OFL.txt`).
- Version unified to `1.0.0` in `src/display/config.ini` and the web UI.
- Documentation reorganised: the top README gives the overview and a user-level getting
  started, and each component folder has its own README with a diagram. `docs/README.md`
  indexes every document, and all diagrams are in `docs/images/`. The Redis key list moved into
  the exporter README and the thresholds into the Grafana README. Removed placeholder and duplicate READMEs.
- Grafana thresholds unified between the HTML panels, the history graphs and the alert rules:
  chassis temperature warning 35°C / critical 40°C on the graphs too, humidity critical also
  below 10% (alert included), memory critical below 10% on the panels, coolant low-side bands
  on the graphs, InfiniBand NIC bands exclusive (>105 / >115°C) as in the alert.
- `src/exporter/requirements.txt` now lists `pymodbus`, `pyserial` and `PyYAML`.
- Python packages and the Grafana HTML panel plugin are pinned to the tested versions, listed
  in `docs/versions.md`.
- Installation: one re-runnable script per side, `src/configure/gadgetini/install.sh` and
  `src/configure/host/install.sh`. They replace the separate USB, Redis and host setup scripts.
  `gadgetini/grafana.sh` installs Grafana 11.2.2, sets the admin password and imports the
  data source, dashboards and alert rules. The serial console is removed from `cmdline.txt`,
  because the UART carries the RS485 link.
  `config.txt` is now extended instead of overwritten, and the Prometheus scrape job is added
  automatically.
- Web UI: removed the reboot button and its `/api/system/reboot` route.
- systemd units: consistent descriptions, `After=redis-server.service`, `multi-user.target`.
  `nvidia-pm.service` is installed only where `nvidia-smi` exists, and
  `mlnx_interface_mgr@.service` only where a Mellanox NIC is present. Removed the duplicate
  `src/gui/deamon/gadgetini_ui.service`.

### Security

- Redis listens only on loopback and the USB link address; the install script sets the `bind`
  line explicitly instead of appending to whatever was there.
- Removed committed local tool settings (`.claude/`) that contained credentials.
- `import_alerts.py` no longer has a built-in Grafana password. Pass `--password` or
  set `GRAFANA_PASSWORD`; otherwise it prompts.

## 0.x - 2025-02 to 2026-11

Pre-release development. The tags `0.2` and `0.3` mark earlier internal snapshots.

[1.0.0]: https://github.com/DEEPGadget/gadgetini/releases/tag/v1.0.0
