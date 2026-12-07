# Installation and services

`src/configure/` holds what turns a fresh board and a host server into a working gadgetini:
setup scripts that run once, the systemd units, the USB network link and the nginx and Redis
configuration.

![deployment](images/configure.svg)

| Path | Contents |
|---|---|
| `usb_net/usb-gadget-config.sh` | gadgetini boot config: SPI1, UART, I2C, USB gadget (`dwc2`, `g_ether`) |
| `usb_net/usb-gadget-gadgetini.sh` | gadgetini side of the USB link: `usb0` = `fd12:3456:789a:1::2/64`, installs `usb-gadget-up.service` |
| `usb_net/usb-gadget-host.sh` | Host side of the USB link: `fd12:3456:789a:1::1/64` (NetworkManager) |
| `redis/setup-redis.sh` | Lets Redis also listen on the USB IPv6 address so the host can write |
| `nginx/default.conf` | `/` → Web UI `:3001`, `/dashboard` → Grafana dashboard of this model |
| `daemons/gadgetini/` | systemd units for gadgetini |
| `daemons/host/` | systemd units for the host, and `install-services.sh` |

The code expects the user `gadgetini` and a checkout at `/home/gadgetini/gadgetini`. The units and
several scripts use that path.

## 1. gadgetini

```bash
git clone https://github.com/DEEPGadget/gadgetini.git /home/gadgetini/gadgetini
cd /home/gadgetini/gadgetini

# Boot config: SPI1, UART, I2C, USB gadget.
# WARNING: overwrites /boot/firmware/config.txt and appends to cmdline.txt.
sudo bash src/configure/usb_net/usb-gadget-config.sh
sudo reboot

# After the reboot: NetworkManager profile for usb0 + usb-gadget-up.service
sudo bash src/configure/usb_net/usb-gadget-gadgetini.sh
```

Install the system packages and the Python dependencies. The services run the system `python3`,
so the packages go there:

```bash
sudo apt install -y redis-server nginx libnginx-mod-http-lua prometheus nodejs npm python3-pip
sudo pip3 install --break-system-packages \
    -r src/exporter/requirements.txt -r src/display/requirements.txt
```

Grafana is not in the Debian archive. Install it from the
[Grafana APT repository](https://grafana.com/docs/grafana/latest/setup-grafana/installation/debian/).
Gen1–2 hardware also needs the ADS1256 driver; see
[src/exporter](../exporter/README.md#dependencies).

Configure Redis, the Web UI and nginx:

```bash
sudo bash src/configure/redis/setup-redis.sh
(cd src/gui/gadgetini-web && npm ci && npm run build)
sudo cp src/configure/nginx/default.conf /etc/nginx/sites-available/default
sudo systemctl reload nginx
```

Set the server model in [`src/display/config.ini`](../display/config.ini). The collector, exporter,
display and the nginx `/dashboard` redirect all read it:

```ini
[PRODUCT]
# dg5W or dg5R
name=dg5W
gpu_count=4
npu_count=0
cpu_count=1
```

Install and start the units:

```bash
sudo cp src/configure/daemons/gadgetini/*.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now redis-server data_crawler sensor_exporter \
    gadgetini_ui display_logo display_pannel usb-gadget-up
```

## 2. Prometheus and Grafana

Add the exporter to `/etc/prometheus/prometheus.yml` and restart Prometheus:

```yaml
scrape_configs:
  - job_name: sensor-exporter-0
    static_configs:
      - targets: ['localhost:9003']
```

Then set up Grafana as described in [src/gui/grafana](../gui/grafana/README.md#setup): HTML panel
plugin, Prometheus data source, dashboard import, alert rules and email.

## 3. Host server

Run this on the server itself (Ubuntu), from a checkout of this repository:

```bash
sudo bash src/configure/daemons/host/install-services.sh
```

It runs `usb-gadget-host.sh` when NetworkManager is active, creates a Python venv in
`/opt/gadgetini/venv`, copies `data_crawler_host.py` to `/opt/gadgetini/`, and installs the units
below. The host collector uses these tools when they are installed: `lm-sensors`, `ipmitool`,
`nvidia-smi`, `furiosa-smi`, `mget_temp` and `sg_ses`.

## Services

### gadgetini (`daemons/gadgetini/`)

| Unit | Type | Purpose |
|---|---|---|
| `data_crawler.service` | always on | Sensor collector and fan curve ([src/exporter](../exporter/README.md)) |
| `sensor_exporter.service` | always on | Prometheus endpoint on `:9003` |
| `gadgetini_ui.service` | always on | Web UI on `:3001` ([src/gui/gadgetini-web](../gui/gadgetini-web/README.md)) |
| `display_pannel.service` | always on | TFT screens ([src/display](../display/README.md)) |
| `display_logo.service` | oneshot | Boot splash on the TFT |
| `usb-gadget-up.service` | oneshot | Brings up `usb0`. Written by `usb-gadget-gadgetini.sh` |

From packages: `redis-server` (`:6379`), `nginx` (`:80`), `prometheus` (`:9090`),
`grafana-server` (`:3000`).

### Host (`daemons/host/`)

| Unit | Type | Purpose |
|---|---|---|
| `data_crawler.service` | always on | Runs `data_crawler_host.py` (root, venv) |
| `gadgetini_net_up.service` | oneshot | Sets `fd12:3456:789a:1::1` on the USB NIC when it appears |
| `nvidia-pm.service` | oneshot | `nvidia-smi -pm 1` (GPU persistence mode) |
| `mlnx_interface_mgr@.service` | template | Copied but not enabled |

## USB network

gadgetini appears to the host as a USB Ethernet device (`g_ether`). Both ends use fixed IPv6
addresses in `fd12:3456:789a:1::/64`: gadgetini `::2` (`usb0`), host `::1` (`enxfef11ad36eb7`
or `usb0`, from the fixed MAC set in `usb-gadget-config.sh`). The host collector writes to Redis
at `[fd12:3456:789a:1::2]:6379`.

## Verify

```bash
systemctl status data_crawler sensor_exporter
redis-cli mget coolant_temp_inlet1 coolant_leak comm_status host_stat
curl -s http://localhost:9003/metrics | grep dlc_system_sensor | head
```

`comm_status` is `ok` when the control board answers. `host_stat` is `1` while the host collector
is writing over the USB link.
