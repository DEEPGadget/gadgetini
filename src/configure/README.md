# Installation and services

`src/configure/` installs gadgetini. There is one install script per side: `gadgetini/install.sh`
for the controller board and `host/install.sh` for the server it is mounted in. Both can be run
again safely; each step checks what is already in place.

gadgetini ships with everything installed. `gadgetini/install.sh` is for preparing a new board or
restoring one; the host script is the one to run when gadgetini is fitted to a server.

![deployment](../../docs/images/configure.svg)

| Path | Contents |
|---|---|
| `gadgetini/install.sh` | Installs everything on gadgetini (steps below) |
| `gadgetini/grafana.sh` | Grafana, admin password, data source, dashboards, alert rules. Called by `install.sh` |
| `gadgetini/nginx.conf` | `/` → Web UI `:3001`, `/dashboard` → Grafana dashboard of this model |
| `gadgetini/systemd/` | systemd units for gadgetini |
| `host/install.sh` | Installs the host collector and the USB link on the server |
| `host/systemd/` | systemd units for the host |

## 1. gadgetini

Requirements: Debian 12 (bookworm)-based OS on the ARM controller board, the user `gadgetini`, and
network access for `apt` and `npm`.

```bash
git clone https://github.com/DEEPGadget/gadgetini.git /home/gadgetini/gadgetini
cd /home/gadgetini/gadgetini
sudo bash src/configure/gadgetini/install.sh dg5W      # or dg5R
sudo reboot                                            # when the script asks for it
```

The checkout must be at `/home/gadgetini/gadgetini`; the units and several programs use that path.
The script does the following:

| Step | What it changes |
|---|---|
| 1. Packages | `redis-server`, `nginx`, `libnginx-mod-http-lua`, `prometheus`, `nodejs`, `npm`, `python3-pip`, `network-manager`, and the Python packages of `src/exporter` and `src/display` |
| 2. Boot configuration | Adds what is missing to `config.txt` (I2C, SPI1, UART, `dwc2`) and to `cmdline.txt` (USB gadget Ethernet with fixed MAC addresses). Backups are kept as `*.bak`. Removes the serial console from `cmdline.txt` and masks the serial login, because the UART carries the RS485 link |
| 3. USB network | NetworkManager profile `usb-gadget-gadgetini`: `usb0` = `fd12:3456:789a:1::2/64` |
| 4. Redis | Listens on `127.0.0.1`, `::1` and `fd12:3456:789a:1::2` only (see [Redis access](#redis-access)) |
| 5. Web UI, nginx | `npm ci && npm run build` as `gadgetini`, then installs `nginx.conf` |
| 6. Prometheus | Adds the `localhost:9003` scrape job to `/etc/prometheus/prometheus.yml`, checked with `promtool` |
| 7. Grafana | `grafana.sh`: Grafana 11.2.2, admin password `deepgadget`, data source, dashboards, alert rules ([details](../gui/grafana/README.md#setup)) |
| 8. Server model | Sets `name=` in `src/display/config.ini` when a model is given |
| 9. Units | Installs and enables the units in `gadgetini/systemd/` |

After the reboot, set the email server in the Web UI (**Email alerts**).

Units with the legacy ADS1256 board also need its driver; see
[src/exporter](../exporter/README.md#dependencies). The device counts (`gpu_count`, …) are set in
the Web UI or in `src/display/config.ini`.

## 2. Host server

Run on the server (Ubuntu, or Rocky/RHEL), from a checkout of this repository:

```bash
sudo bash src/configure/host/install.sh
```

| Step | What it changes |
|---|---|
| 1. Packages | `lm-sensors`, `ipmitool`, `sg3-utils` (`apt` or `dnf`) |
| 2. Collector | Python venv in `/opt/gadgetini/venv` with `redis`, and `data_crawler_host.py` in `/opt/gadgetini/` |
| 3. USB network | `fd12:3456:789a:1::1/64` on the gadgetini USB NIC (`enxfef11ad36eb7`). Adds a NetworkManager profile when NetworkManager runs |
| 4. Units | Installs and starts the units in `host/systemd/`. `nvidia-pm.service` only when `nvidia-smi` is present |

`nvidia-smi`, `furiosa-smi` and `mget_temp` come with the GPU, NPU and NIC drivers and are used when
present.

## Services

### gadgetini (`gadgetini/systemd/`)

| Unit | Type | User | Purpose |
|---|---|---|---|
| `data_crawler.service` | always on | gadgetini | Sensor collector and fan control ([src/exporter](../exporter/README.md)) |
| `sensor_exporter.service` | always on | gadgetini | Prometheus endpoint on `:9003` |
| `gadgetini_ui.service` | always on | root | Web UI on `:3001` ([src/gui/gadgetini-web](../gui/gadgetini-web/README.md)) |
| `display_pannel.service` | always on | gadgetini | TFT screens ([src/display](../display/README.md)) |
| `display_logo.service` | oneshot | gadgetini | Boot splash on the TFT |
| `usb-gadget-up.service` | oneshot | root | Brings up `usb0` |

From packages: `redis-server` (`:6379`), `nginx` (`:80`), `prometheus` (`:9090`),
`grafana-server` (`:3000`).

### Host (`host/systemd/`)

| Unit | Type | Purpose |
|---|---|---|
| `data_crawler.service` | always on | Runs `data_crawler_host.py` as root |
| `gadgetini_net_up.service` | oneshot | Sets `fd12:3456:789a:1::1` whenever the USB NIC appears |
| `nvidia-pm.service` | oneshot | `nvidia-smi -pm 1` (GPU persistence mode) |

## USB network

gadgetini appears to the host as a USB Ethernet device (`g_ether`). The MAC addresses are fixed in
`cmdline.txt`, so the host interface is always `enxfef11ad36eb7`. Both ends use fixed addresses in
`fd12:3456:789a:1::/64`: gadgetini `::2`, host `::1`. The host collector writes to Redis at
`[fd12:3456:789a:1::2]:6379`.

## Redis access

Redis has no password. `install.sh` therefore limits where it listens: loopback, and the USB link
address. The USB network exists only on the cable between gadgetini and its own host, so Redis is
not reachable from the management network. Protected mode is off because it would also refuse the
host; the `bind` line is what restricts access.

## Verify

```bash
systemctl status data_crawler sensor_exporter gadgetini_ui display_pannel
redis-cli mget coolant_temp_inlet1 coolant_leak comm_status host_stat
curl -s http://localhost:9003/metrics | grep dlc_system_sensor | head
```

`comm_status` is `ok` when the control board answers. `host_stat` is `1` while the host collector
is writing over the USB link.
