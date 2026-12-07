# gadgetini

gadgetini is the monitoring and cooling controller for the Direct Liquid Cooling (DLC) systems in
[DeepGadget](https://deepgadget.com/) servers (**dg5W**, **dg5R**). It runs on an ARM-based
controller board mounted in the server.

- Reads the coolant and chassis sensors, and drives the pumps and fans with a temperature-based fan curve
- Collects host telemetry (CPU, GPU, NPU, NIC, NVMe, PCIe switch) over a USB network link
- Shows live status on a TFT display on the front of the chassis
- Serves a web settings page, Grafana dashboards and email alerts

**Contents:** [Architecture](#architecture) · [Components](#components) ·
[Getting started](#getting-started) · [Repository layout](#repository-layout) ·
[Security notes](#security-notes) · [License](#license)

## Architecture

![gadgetini architecture](docs/images/architecture.svg)

All components on gadgetini exchange data through Redis. The Data Crawler writes sensor values,
the Host Crawler writes host telemetry over the USB link, and the Exporter, Display and Web UI
read them. Each box with a `.service` badge is a systemd unit.

## Components

### Data Crawler · [src/exporter](src/exporter/README.md)

- `data_crawler.py`: one loop every second. Reads coolant temperature, leak and level from the
  control board (Gen3) or the ADS1256 board (Gen1–2), detected at startup, and air temperature and
  humidity from directly attached sensors.
- Fan curve: the fans follow the highest duty requested by coolant, chassis and PCIe switch
  temperatures. Manual PWM mode is switched from the Web UI.
- `pcb_config.yaml` holds the Modbus settings, fan curve and wiring, and is reloaded while running.
- Keeps running while the control board is off, so air values keep updating.

### Host Crawler · [src/exporter](src/exporter/README.md#host-crawler-data_crawler_hostpy)

- `data_crawler_host.py` runs on the host server every second and writes CPU, memory, GPU, NPU,
  NIC, NVMe and PCIe switch values into gadgetini's Redis over the USB network.
- Values expire when the host stops, so gadgetini never shows stale host data.

### Exporter · [src/exporter](src/exporter/README.md#exporter-sensor_exporterpy)

- `sensor_exporter.py` publishes the Redis values as the Prometheus metric `dlc_system_sensor` on
  `:9003`. Prometheus scrapes it and Grafana reads from Prometheus.

### Display · [src/display](src/display/README.md)

- Cycles through screens (viewers) on the 320 × 170 TFT, each with a live graph and the current
  values, plus 24-hour history graphs.
- A full-screen warning takes over while a coolant leak is detected.
- Which sensors and screens exist is defined per model in `profiles/<model>.json`; which screens
  rotate is set in `config.ini`.

### Web UI · [src/gui/gadgetini-web](src/gui/gadgetini-web/README.md)

- Settings page at `http://<gadgetini-ip>/` (Next.js behind nginx), in English and Korean.
- Control mode and manual PWM, fan curve, display screens, server model, email alert server,
  IP address and reboot.

### Grafana · [src/gui/grafana](src/gui/grafana/README.md)

- Dashboard at `http://<gadgetini-ip>/dashboard`; nginx redirects to the dashboard of the
  configured model.
- Alert rules for cooling, environment, compute and InfiniBand NIC, sent by email.

### Installation and services · [src/configure](src/configure/README.md)

- One install script for gadgetini and one for the host server. They set up the packages, boot
  configuration, USB network link, Redis, nginx, Prometheus and the systemd units.

## Getting started

On gadgetini (Debian 12-based OS, user `gadgetini`):

```bash
git clone https://github.com/DEEPGadget/gadgetini.git /home/gadgetini/gadgetini
cd /home/gadgetini/gadgetini
sudo bash src/configure/gadgetini/install.sh dg5W      # or dg5R
sudo reboot
```

On the host server, from a checkout of this repository:

```bash
sudo bash src/configure/host/install.sh
```

Then install Grafana and import the dashboard and alert rules
([src/gui/grafana](src/gui/grafana/README.md#setup)). Open `http://<gadgetini-ip>/` for settings
and `http://<gadgetini-ip>/dashboard` for the dashboard.

What each script changes, the systemd units and the USB network are described in
[src/configure](src/configure/README.md).

## Repository layout

| Path | Contents |
|---|---|
| [`src/exporter/`](src/exporter/README.md) | Data Crawler, Host Crawler, Exporter, fake-data tests |
| [`src/display/`](src/display/README.md) | TFT display program, model profiles, fonts |
| [`src/gui/gadgetini-web/`](src/gui/gadgetini-web/README.md) | Web UI |
| [`src/gui/grafana/`](src/gui/grafana/README.md) | Dashboards, alert rules, import and branding tools |
| [`src/configure/`](src/configure/README.md) | Install scripts and systemd units for gadgetini and the host |
| `src/gui/gadgetini-cluster/` | Multi-node view (not installed by default) |
| `src/util/` | `ggtntool.sh` command-line helper |
| `docs/` | [Redis keys](docs/redis-keys.md), [alert thresholds](docs/thresholds.md) |

## Security notes

Redis has no password. `install.sh` makes it listen only on loopback and on the USB link to the
host, so it cannot be reached from the management network
([details](src/configure/README.md#redis-access)).

## License

Copyright (C) 2025-2026 MANYCORESOFT Co., Ltd. (DeepGadget)

gadgetini is free software: you can redistribute it and/or modify it under the terms of the GNU
Lesser General Public License as published by the Free Software Foundation, either version 3 of
the License, or (at your option) any later version. See [COPYING.LESSER](COPYING.LESSER) and
[COPYING](COPYING).

Third-party components and their licenses are listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
