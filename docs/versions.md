# Software versions

The versions gadgetini 1.0.0 was tested with. The install scripts install these versions, so a
new unit matches the tested one.

Where a version is set:

| What | Set in |
|---|---|
| Python packages | `src/exporter/requirements.txt`, `src/display/requirements.txt` (`==`) |
| Node.js packages | `src/gui/gadgetini-web/package-lock.json` (`npm ci` installs exactly these) |
| Grafana | `GRAFANA_VERSION` in `src/configure/gadgetini/grafana.sh` |
| Grafana plugin | `src/gui/grafana/common/grafana-config.sh` |
| Debian packages | Debian 12 (bookworm) repository; `apt` installs the current bookworm version |

To change a version, change it in the file above, test it on a unit, and update the tables below.

## Operating system and services

| Software | Version |
|---|---|
| OS | Debian 12 (bookworm)-based, arm64 |
| Linux kernel | 6.6.31 |
| Python | 3.11.2 |
| Node.js | 18.19.0 |
| npm | 9.2.0 |
| Redis | 7.0.15 |
| nginx | 1.22.1 |
| Prometheus | 2.42.0 |
| Grafana | 11.2.2 |
| Grafana plugin `gapit-htmlgraphics-panel` | 2.2.3 |

## Python packages

| Package | Version | Used by |
|---|---|---|
| redis | 5.2.1 | exporter, display |
| jsons | 1.6.3 | exporter |
| rich | 15.0.0 | exporter |
| prometheus-client | 0.21.0 | exporter |
| numpy | 1.24.2 | exporter, display |
| PyYAML | 6.0.3 | exporter |
| pymodbus | 3.13.0 | exporter |
| pyserial | 3.5 | exporter |
| Adafruit-Blinka | 8.49.0 | exporter, display |
| adafruit-circuitpython-hdc302x | 1.0.10 | exporter |
| adafruit-circuitpython-ahtx0 | 1.0.30 | exporter |
| adafruit-circuitpython-dht | 4.0.5 | exporter |
| mpu6050-raspberrypi | 1.2 | exporter |
| RPi.GPIO | 0.7.1a4 | exporter, display |
| spidev | 3.5 | exporter |
| Pillow | 9.4.0 | display |
| opencv-python | 4.11.0.86 | display |
| adafruit-circuitpython-rgb-display | 3.12.6 | display |

## Web UI

| Package | Version |
|---|---|
| next | 15.5.25 |
| react, react-dom | 19.0.0 |

The full list is in `package-lock.json`.

## Host server

`src/configure/host/install.sh` installs `redis` (Python) in its own virtual environment, and
`lm-sensors`, `ipmitool`, `sg3-utils` and `pciutils` from the host's distribution. The GPU, NPU
and NIC tools come with their drivers.
