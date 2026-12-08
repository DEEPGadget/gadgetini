# Changelog

All notable changes to gadgetini are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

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
