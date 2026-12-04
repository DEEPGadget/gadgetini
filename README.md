# gadgetini

gadgetini is the monitoring and cooling controller for the Direct Liquid Cooling (DLC)
systems in [DeepGadget](https://deepgadget.com/) servers (**dg5W**, **dg5R**).

It runs on a Raspberry Pi 4 mounted in the server and does five things:

- reads the DLC sensors: coolant temperatures, leak, level, flow, chassis air and vibration
- drives the pumps and fans through a custom RS485 control board (PCB), using a temperature-based fan curve
- collects host telemetry (CPU, GPU, NPU, NIC, NVMe, PCIe switch) over a USB network link
- shows live status on a 1.9" TFT display on the front of the chassis
- exports Prometheus metrics and serves Grafana dashboards, alert rules and a web settings UI

## Architecture

```mermaid
flowchart LR
  subgraph HOST["Host server (dg5W / dg5R)"]
    HC["data_crawler_host.py<br/>CPU · GPU · NPU · NIC · NVMe · PCIe switch"]
  end

  subgraph PI["gadgetini — Raspberry Pi 4"]
    DC["data_crawler.py<br/>sensor collector + fan curve"]
    R[("Redis :6379")]
    EX["sensor_exporter.py :9003"]
    PR["Prometheus :9090"]
    GF["Grafana :3000"]
    TFT["display_main.py<br/>TFT display"]
    UI["Web UI (Next.js) :3001"]
    NG["nginx :80"]
  end

  PCB["PCB control board<br/>pumps · fans · coolant sensors"]
  ADS["ADS1256 ADC<br/>legacy hw"]
  ENV["HDC302x / AHT20 / DHT11<br/>MPU6050"]

  HC -- "USB network, IPv6" --> R
  PCB <-- "Modbus RTU / RS485" --> DC
  ADS -- SPI --> DC
  ENV -- "I2C / GPIO" --> DC
  DC --> R
  R --> EX --> PR --> GF
  R --> TFT
  UI <-- "control mode, manual PWM" --> R
  NG -- "/" --> UI
  NG -- "/dashboard" --> GF
```

### Sensor backend detection

`data_crawler.py` picks its backend once at startup with
[`pcb_driver.detect_backend()`](src/exporter/pcb_driver.py):

| Hardware | Detected by | Coolant / leak / level | Pumps and fans |
|---|---|---|---|
| **Gen3** (PCB control board) | no ADS1256 on SPI | PCB over Modbus RTU | Fan curve ([`pcb_control.py`](src/exporter/pcb_control.py)) or manual PWM |
| **Gen1–2** (legacy) | ADS1256 present | ADS1256 (SPI) | not controlled |

Air temperature, humidity and chassis vibration come from sensors attached to the Pi on
both generations. That lets one image run on both.

On the Gen3 path, `data_crawler` runs a health check every cycle. While the PCB does not
answer, it skips the PCB poll and keeps collecting the Pi-attached sensors.

> **PCB power (Rev_C).** The current board is powered only from the mainboard 12 V rail.
> Coolant, leak and level readings are therefore unavailable while the server is off. Air
> temperature, humidity and vibration keep working because they are attached to the Pi.
> Rev_D adds 5 V standby power.

## Hardware

| Part | Details |
|---|---|
| Compute | Raspberry Pi 4 Model B, Raspberry Pi OS 12 (bookworm, 64-bit) |
| Control board (Gen3) | Isolated RS485 Modbus RTU. 12 PWM channels: pump CH1–4 (1 kHz), fan CH5–12 (25 kHz). Tach inputs, NTC inputs CH13–16, leak (AIN), level (DIN) |
| Display | Adafruit 1.9" 320×170 ST7789 TFT (SPI) |
| Coolant sensors | 10k NTC × up to 4 (inlet1/outlet1/inlet2/outlet2), leak, level. Flow is estimated from pump duty |
| Environment sensors | HDC302x, AHT20 or DHT11 (auto-detected). MPU6050 for chassis vibration (dg5W only) |
| Legacy ADC (Gen1–2) | Waveshare High-Precision AD/DA board (ADS1256) |
| Host link | USB gadget Ethernet (`g_ether`). Pi `fd12:3456:789a:1::2`, host `fd12:3456:789a:1::1` |

## Installation

The code expects the user `gadgetini` and a checkout at `/home/gadgetini/gadgetini`.
The systemd units and several scripts use that path.

### 1. Raspberry Pi

```bash
git clone https://github.com/DEEPGadget/gadgetini.git /home/gadgetini/gadgetini
cd /home/gadgetini/gadgetini

# Boot config: SPI1, UART, I2C, USB gadget (dwc2 + g_ether).
# WARNING: overwrites /boot/firmware/config.txt and appends to cmdline.txt.
sudo bash src/configure/usb_net/usb-gadget-config.sh
sudo reboot

# After the reboot: NetworkManager profile for usb0 + usb-gadget-up.service
sudo bash src/configure/usb_net/usb-gadget-gadgetini.sh
```

Install the system packages and Python dependencies. The services run the system
`python3`, so the Python packages are installed into it:

```bash
sudo apt install -y redis-server nginx libnginx-mod-http-lua prometheus nodejs npm python3-pip
sudo pip3 install --break-system-packages \
    -r src/exporter/requirements.txt -r src/display/requirements.txt
```

Grafana is not in the Debian archive. Install it from the
[Grafana APT repository](https://grafana.com/docs/grafana/latest/setup-grafana/installation/debian/).

Legacy Gen1–2 hardware only: clone the ADS1256 driver as well.

```bash
git clone https://github.com/waveshare/High-Precision-AD-DA-Board-Code \
          /home/gadgetini/High-Precision-AD-DA-Board-Code
```

Configure Redis, the web UI and nginx:

```bash
# Redis: also listen on the USB IPv6 address so the host can write to it
sudo bash src/configure/redis/setup-redis.sh

# Web UI
(cd src/gui/gadgetini-web && npm ci && npm run build)

# nginx: http://<pi>/ → web UI, http://<pi>/dashboard → Grafana dashboard for this model
sudo cp src/configure/nginx/default.conf /etc/nginx/sites-available/default
sudo systemctl reload nginx
```

Set the server model in [`src/display/config.ini`](src/display/config.ini). The
collector, exporter and display all read the model from this file.

```ini
[PRODUCT]
# dg5W or dg5R
name=dg5W
gpu_count=4
npu_count=0
cpu_count=1
```

Install and start the services:

```bash
sudo cp src/configure/daemons/gadgetini/*.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now redis-server data_crawler sensor_exporter \
    gadgetini_ui display_logo display_pannel usb-gadget-up
```

### 2. Prometheus and Grafana (on the Pi)

Add the exporter to `/etc/prometheus/prometheus.yml` and restart Prometheus:

```yaml
scrape_configs:
  - job_name: sensor-exporter-0
    static_configs:
      - targets: ['localhost:9003']
```

In Grafana:

1. Install the HTML panel plugin: `sudo grafana-cli plugins install gapit-htmlgraphics-panel`.
2. Add a Prometheus data source (`http://localhost:9090`).
3. Import the dashboard for your model with **Dashboards → New → Import**:
   `src/gui/grafana/<model>/<model>_dashboard.json`. The `/dashboard` route in nginx
   expects its fixed UID (`dg5W-dashboard-v1` / `dg5R-dashboard-v1`), so keep it.
4. Import the alert rules:

   ```bash
   python3 src/gui/grafana/common/import_alerts.py <model>/<model>_alert.json   # prompts for the admin password
   ```

5. Optional: `src/gui/grafana/common/grafana-config.sh` replaces the Grafana branding with
   gadgetini's. See the Grafana note in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Alert thresholds and the reasoning behind them are in [docs/thresholds.md](docs/thresholds.md).

### 3. Host server

Run the following on the server itself (Ubuntu). It sets up the USB network link,
installs a Python venv in `/opt/gadgetini/venv`, copies `data_crawler_host.py`, and installs
`data_crawler.service`, `gadgetini_net_up.service` and `nvidia-pm.service`:

```bash
sudo bash src/configure/daemons/host/install-services.sh
```

The host collector calls these tools when they are present: `lm-sensors`, `ipmitool`,
`nvidia-smi` (GPU), `furiosa-smi` (FuriosaAI NPU on dg5R) and `mget_temp` (Mellanox NIC).

### Verify

```bash
systemctl status data_crawler sensor_exporter
redis-cli mget coolant_temp_inlet1 coolant_leak comm_status host_stat
curl -s http://localhost:9003/metrics | grep dlc_system_sensor | head
```

`comm_status` is `ok` when the PCB answers. `host_stat` is `1` while the host collector
is writing over the USB link.

## Services

Units for the Pi are in [`src/configure/daemons/gadgetini/`](src/configure/daemons/gadgetini/):

| Unit | Type | Purpose |
|---|---|---|
| `data_crawler.service` | always-on | Sensor collector and fan curve, writes to Redis |
| `sensor_exporter.service` | always-on | Prometheus endpoint on `:9003` |
| `gadgetini_ui.service` | always-on | Web settings UI on `:3001` |
| `display_pannel.service` | always-on | TFT live status loop |
| `display_logo.service` | oneshot | Boot splash on the TFT |
| `usb-gadget-up.service` | oneshot | Brings up the USB link to the host |

Units for the host are in [`src/configure/daemons/host/`](src/configure/daemons/host/).

## Configuration

| File | What it controls |
|---|---|
| [`src/display/config.ini`](src/display/config.ini) | Server model and device counts, TFT orientation, which screens rotate |
| [`src/exporter/pcb_config.yaml`](src/exporter/pcb_config.yaml) | Modbus port/baud, initial PWM duty, fan curve, wiring map. Reloaded live. Factory values are in `pcb_defaults.yaml` |
| [`src/exporter/machine_config.py`](src/exporter/machine_config.py) | Coolant NTC channel map per model |
| [`src/display/profiles/`](src/display/profiles/) | Sensors and screens shown on the TFT, per model |

Most of these can also be changed in the web UI (`http://<pi>/`): fan curve, control
mode, manual PWM, display screens and email alerts.

## Documentation

- [docs/display.md](docs/display.md): TFT display system, viewers and profiles
- [docs/redis-keys.md](docs/redis-keys.md): every Redis key, its unit and who writes it
- [docs/thresholds.md](docs/thresholds.md): alert thresholds and fan-curve anchors
- [docs/testing.md](docs/testing.md): fake-sensor scenarios for testing the UI without hardware
- [CHANGELOG.md](CHANGELOG.md)

## Security notes

gadgetini is meant for a trusted management network. Before deploying, keep in mind:

- Change the default passwords of the Pi account and the Grafana `admin` user.
- The web UI on `:3001` has no login, and it can change fan and pump settings and reboot
  the Pi. Do not expose it outside the management network.
- `setup-redis.sh` turns off Redis protected mode so the host can write over the USB link.
  Redis has no password, so keep port 6379 off untrusted networks.

## License

Copyright (C) 2025-2026 MANYCORESOFT Co., Ltd. (DeepGadget)

gadgetini is free software: you can redistribute it and/or modify it under the terms of the
GNU Lesser General Public License as published by the Free Software Foundation, either
version 3 of the License, or (at your option) any later version. See
[COPYING.LESSER](COPYING.LESSER) and [COPYING](COPYING).

Third-party components and their licenses are listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
