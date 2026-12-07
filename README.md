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
[License](#license)

## Architecture

![gadgetini architecture](docs/images/architecture.svg)

All components on gadgetini exchange data through Redis. The Data Crawler writes sensor values,
the Host Crawler writes host telemetry over the USB link, and the Exporter, Display and Web UI
read them. Each box with a `.service` badge is a systemd unit.

## Components

### Data Crawler · [src/exporter](src/exporter/README.md)

- `data_crawler.py`: one loop every second. Reads coolant temperature, leak and level from the
  control board or, on older units, the ADS1256 board (detected at startup), and air temperature and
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
  configuration, USB network link, Redis, nginx, Prometheus, Grafana and the systemd units.

## Getting started

gadgetini ships installed and configured, with its IP address set as agreed with the customer.
The user manuals describe each screen in detail; this is the short version.

### 1. Network

Connect the gadgetini LAN port (front of the server) to a network that the user PC can reach.
The current IP address is shown at the bottom right of the front TFT display.

| Setup | Requirements |
|---|---|
| DHCP (recommended) | gadgetini in DHCP mode, on a LAN with a DHCP server. A plain L2 switch has none |
| Static IP, through a switch | Static addresses in the same subnet on gadgetini and the PC |
| Static IP, direct cable | gadgetini cabled straight to the PC; static addresses in the same subnet |
| Another network | A routed path from the PC to gadgetini; may need network changes |

The address mode (DHCP or static) is changed in the Web UI (**System → Network Mode**).

### 2. Web UI: `http://<gadgetini-ip>/`

| Panel | Settings |
|---|---|
| Header | Software version, English / Korean, reboot |
| System | Current IP, server model (dg5R / dg5W), **Open Dashboard**, network mode (DHCP / static) |
| Email Alert | SMTP server for alert emails |
| LCD Control | Display on/off, orientation, screen rotation time, device counts (GPU, CPU, NVMe), which screens are shown |
| Control Board | Board status, Auto / Manual mode, current pump and fan duty, manual PWM, fan curve |

In **Auto** mode the fans follow the fan curve: each source (coolant outlet, chassis temperature)
asks for a duty between its idle and warning temperatures, and the highest one is applied
(the PCIe switch is a third source on servers that have a switch board).

### 3. Dashboard: `http://<gadgetini-ip>/dashboard`

| Row | Shows |
|---|---|
| System Summary | Overall state as a background colour (green / yellow / red), and the active alerts |
| Detailed | Cooling Health (coolant loop diagram and sensors), Compute Health (AI processors, CPUs, memory), Network Health (link status, InfiniBand NIC temperature) |
| History | The last 24 hours, with warning and critical periods marked |

The colours and alert limits follow the [thresholds](src/gui/grafana/README.md#thresholds).

To build a new gadgetini or reinstall one, see [src/configure](src/configure/README.md).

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
| [`docs/`](docs/README.md) | Index of all documents, and all diagrams |

## License

Copyright (C) 2025-2026 MANYCORESOFT Co., Ltd. (DeepGadget)

gadgetini is free software: you can redistribute it and/or modify it under the terms of the GNU
Lesser General Public License as published by the Free Software Foundation, either version 3 of
the License, or (at your option) any later version. See [COPYING.LESSER](COPYING.LESSER) and
[COPYING](COPYING).

Third-party components and their licenses are listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
