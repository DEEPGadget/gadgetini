# gadgetini

gadgetini is the monitoring and cooling controller for the Direct Liquid Cooling (DLC) systems in
[DeepGadget](https://deepgadget.com/) servers (**dg5W**, **dg5R**). It runs on an ARM-based
controller board mounted in the server.

- Reads the coolant and chassis sensors, and drives the pumps and fans with a temperature-based fan curve
- Collects host telemetry (CPU, GPU, NPU, NIC, NVMe, PCIe switch) over a USB network link
- Shows live status on a TFT display on the front of the chassis
- Serves a web settings page, Grafana dashboards and email alerts

**Contents:** [Architecture](#architecture) · [Components](#components) ·
[Supported hardware](#supported-hardware) · [Getting started](#getting-started) ·
[Repository layout](#repository-layout) · [Documentation](#documentation) ·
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

- Setup scripts for the boot configuration, the USB network link, Redis and nginx.
- systemd units for gadgetini and the host server.

## Supported hardware

| Part | Details |
|---|---|
| Servers | DeepGadget dg5W (NVIDIA GPU), dg5R (FuriosaAI RNGD NPU) |
| Controller | ARM-based board (arm64), Debian 12 (bookworm)-based OS |
| Control board (Gen3) | RS485 Modbus RTU. 12 PWM channels: pumps CH1–4, fans CH5–12. Tach, NTC, leak and level inputs |
| Legacy sensor board (Gen1–2) | ADS1256 ADC. Sensors only, no pump or fan control |
| Coolant sensors | Up to 4 NTC (inlet/outlet × 2 loops), leak, level. Flow is estimated from pump duty |
| Air sensors | HDC302x, AHT20 or DHT11 (detected automatically) |
| Display | 1.9" 320 × 170 ST7789 TFT (SPI) |
| Host link | USB gadget Ethernet. gadgetini `fd12:3456:789a:1::2`, host `fd12:3456:789a:1::1` |

## Getting started

The full steps are in [src/configure](src/configure/README.md). In short:

1. **gadgetini**: clone to `/home/gadgetini/gadgetini`, run the boot and USB network scripts,
   install the packages, set the model in `src/display/config.ini`, and enable the units.
2. **Prometheus and Grafana**: add the exporter to Prometheus, then import the dashboard and alert
   rules ([src/gui/grafana](src/gui/grafana/README.md#setup)).
3. **Host server**: run `src/configure/daemons/host/install-services.sh` on the server.
4. Open `http://<gadgetini-ip>/` for settings and `http://<gadgetini-ip>/dashboard` for the
   dashboard.

## Repository layout

| Path | Contents |
|---|---|
| [`src/exporter/`](src/exporter/README.md) | Data Crawler, Host Crawler, Exporter, fake-data tests |
| [`src/display/`](src/display/README.md) | TFT display program, model profiles, fonts |
| [`src/gui/gadgetini-web/`](src/gui/gadgetini-web/README.md) | Web UI |
| [`src/gui/grafana/`](src/gui/grafana/README.md) | Dashboards, alert rules, import and branding tools |
| [`src/configure/`](src/configure/README.md) | Setup scripts, systemd units, nginx and Redis config |
| `src/gui/gadgetini-cluster/` | Multi-node view (not installed by default) |
| `src/util/` | `ggtntool.sh` command-line helper |
| `docs/` | Cross-component reference (below) |

## Documentation

- [docs/redis-keys.md](docs/redis-keys.md): every Redis key, its unit and who writes it
- [docs/thresholds.md](docs/thresholds.md): alert thresholds and fan-curve anchors
- [CHANGELOG.md](CHANGELOG.md)

## Security notes

gadgetini is meant for a trusted management network. Before deploying:

- Change the default passwords of the gadgetini login account and the Grafana `admin` user.
- The Web UI has no login, and it can change fan and pump settings and reboot gadgetini. Do not
  expose it outside the management network.
- `setup-redis.sh` turns off Redis protected mode so the host can write over the USB link. Redis
  has no password, so keep port 6379 off untrusted networks.

## License

Copyright (C) 2025-2026 MANYCORESOFT Co., Ltd. (DeepGadget)

gadgetini is free software: you can redistribute it and/or modify it under the terms of the GNU
Lesser General Public License as published by the Free Software Foundation, either version 3 of
the License, or (at your option) any later version. See [COPYING.LESSER](COPYING.LESSER) and
[COPYING](COPYING).

Third-party components and their licenses are listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
