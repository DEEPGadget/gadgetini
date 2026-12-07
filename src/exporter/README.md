# Data Crawler, Host Crawler and Exporter

`src/exporter/` contains the programs that read sensors, drive the pumps and fans, and publish the
values. On gadgetini, everything is exchanged through Redis. The host server writes into the same
Redis over the USB network link.

![exporter components](../../docs/images/exporter.svg)

| Program | Runs on | Unit | What it does |
|---|---|---|---|
| `data_crawler.py` | gadgetini | `data_crawler.service` | Reads the DLC sensors, runs the fan curve or manual PWM, writes Redis |
| `data_crawler_host.py` | host server | `data_crawler.service` (host) | Reads host telemetry, writes it to gadgetini's Redis over USB |
| `sensor_exporter.py` | gadgetini | `sensor_exporter.service` | Exposes Redis values as Prometheus metrics on `:9003` |

## Data Crawler (`data_crawler.py`)

One process, one loop. Each cycle (`loop.cycle_seconds` in `pcb_config.yaml`, 1 s by default):

1. **Control board**: reload `pcb_config.yaml` if it changed, run a health check against the control
   board, and if it answers, poll it and apply the fan curve (auto) or the manual PWM targets
   (manual). The control mode comes from the Redis key `control_mode`, which the Web UI sets.
   The collector always starts in `auto`.
2. **ADS1256 board** (older units): read the coolant channels from it.
3. Both: read air temperature and humidity, and set `host_stat` (whether the host is writing).

The loop keeps running while the control board is off, so air values keep updating.
`comm_status` reports the link to the board: `ok`, then `timeout` after 3 failed cycles and
`disconnected` after 10 (`comm` in `pcb_config.yaml`).

| Module | Role |
|---|---|
| `pcb_driver.py` | `detect_backend()`, `PCBDriver`: Modbus RTU client, health check, register reads, PWM writes, ΔT, leak debounce |
| `pcb_control.py` | `FanCurveController`, `apply_manual_pwm()`, `ConfigReloader` (hot reload of `pcb_config.yaml`) |
| `dlc_sensors.py` | Directly attached sensors: air temperature and humidity, and the coolant readings of the legacy ADS1256 board |
| `redis_keys.py` | Key names shared by the modules |
| `machine_config.py` | Model name and device counts from `src/display/config.ini`, coolant channel map per model |

### Backend detection

`pcb_driver.detect_backend()` picks the backend once at startup:

| Hardware | Detected by | Coolant, leak, level | Pumps and fans |
|---|---|---|---|
| **Control board** (PCB) | no ADS1256 on SPI | control board over RS485 Modbus RTU | fan curve or manual PWM |
| **ADS1256 board** (legacy) | ADS1256 present | ADS1256 (SPI) | not controlled |

Air temperature and humidity come from sensors attached directly to gadgetini (HDC302x, AHT20 or
DHT11, detected in that order), so one image runs on both boards.

> **Control board power (Rev_C).** The board is powered from the mainboard 12 V rail only, so
> coolant, leak and level readings stop while the server is off. Air temperature and humidity
> keep working. Rev_D adds 5 V standby power.

### `pcb_config.yaml`: control board settings

`pcb_config.yaml` holds everything `data_crawler.py` needs to talk to the control board and to
drive the pumps and fans. `data_crawler.py` reads it at startup and reloads it when the file
changes, so edits take effect without a restart. The Web UI writes the fan curve part of it, and
its **Reset** button copies the factory file `pcb_defaults.yaml` over it.

| Section | What it controls | Change it when |
|---|---|---|
| `modbus` | How to reach the board: serial ports and baud rates (tried in order), slave address, timeout | The board is on another port or speed |
| `loop.cycle_seconds` | How often the loop runs (1 s) | Rarely |
| `comm` | After how many failed polls the status becomes `timeout`, then `disconnected` | Rarely |
| `pwm_freq` | PWM frequency of the board timers: pumps 1 kHz, fans 25 kHz | The pump or fan model changes |
| `initial_pwm_duty` | Duty set on each channel when the board connects, in 0.1 % steps (`600` = 60 %) | The pump start speed should change |
| `pump` | Pump duty range (`min_duty`, `max_duty`) and the constants for the estimated flow | The pump model changes |
| `fan_curve.sources` | The fan curve (below) | Tuning fan speed against temperature |
| `wiring` | Which board channel is which coolant sensor, level and leak input, pump, fan and fan tachometer | The harness is wired differently |

#### Fan curve

Each entry in `fan_curve.sources` turns one temperature into a fan duty:

```yaml
- key: coolant
  redis_key: coolant_temp_outlet1   # temperature to follow
  min_temp: 27                      # at or below this: min_duty
  max_temp: 65                      # at or above this: max_duty
  min_duty: 80                      # 8 %
  max_duty: 1000                    # 100 %
```

Between `min_temp` and `max_temp` the duty rises linearly. Every source is evaluated each second
and the fans get the **highest** duty any source asks for. The shipped sources are coolant outlet,
chassis air and the PCIe switch; the switch source is used only when the host reports a switch
board (`present_key`), and asks for full speed if its reading is missing (`on_missing: max`).

The fan curve does not change the pumps: they run at `initial_pwm_duty`, kept within
`pump.min_duty`–`pump.max_duty`. The `max_temp` values follow the
[thresholds](../gui/grafana/README.md#thresholds); the reasoning is at the top of `pcb_control.py`.

## Host Crawler (`data_crawler_host.py`)

Runs on the host server every second, as root, from `/opt/gadgetini/venv` (installed by
[`src/configure/host/install.sh`](../configure/README.md#2-host-server)). It writes
to gadgetini's Redis over the USB link.

| Data | Source |
|---|---|
| CPU temperature, power, usage | `sensors -j`, `ipmitool`, AMD HSMP, `/proc/stat` |
| Memory | `/proc/meminfo` |
| NVIDIA GPU | `nvidia-smi` |
| FuriosaAI NPU (dg5R) | `furiosa-smi` |
| NIC link state, InfiniBand NIC temperature | `ip link`, `mget_temp` |
| NVMe temperature | `sensors` |
| PCIe switch temperature | SES pages of the Broadcom PEX89000 switch (`sg_ses`) |

Chip, NVMe and PCIe switch keys are written with a TTL, so a removed device or a stopped host
shows up as a missing key instead of a stale value. `host_ttl` expires after 7 s; gadgetini uses
it to tell whether the host is writing.

## Exporter (`sensor_exporter.py`)

Serves one metric family, `dlc_system_sensor`, on port 9003 (`/metrics`), with the
labels `server`, `component`, `metric`, `unit` and `extra`. Only keys that exist in Redis are
exported, so missing sensors do not appear as zeros.

```text
dlc_system_sensor{server="dg5W",component="cooling",metric="inlet1_temp",unit="°C",extra=""} 31.2
```

`sensor_exporter` exports GPU/NPU index `i` only when `i < gpu_count / npu_count` in
`config.ini` **and** `*_temp_{i}` exists. The exported components are `gpu{i}` / `npu{i}`
(Grafana selector: `component=~"(gpu|npu)[0-9]+"`).

## Redis keys

Every component exchanges data through the Redis instance on gadgetini. Keys use flat names.
The constants for the keys `data_crawler` writes are in `redis_keys.py`.

Writers:

- **crawler**: `data_crawler.py` on gadgetini
- **host**: `data_crawler_host.py` on the host server, writing over the USB link
- **web UI**: the Next.js settings UI

`sensor_exporter`, the TFT display and the web UI read these keys.

A key that is **absent** means "no data" (sensor missing, host stopped, TTL expired).
Readers must treat absence as unknown, not as zero.

### Coolant and environment (crawler)

| Key | Unit / values | Notes |
|---|---|---|
| `coolant_temp_inlet1`, `coolant_temp_outlet1` | °C | NTC via PCB (CH13/14) or ADS1256 |
| `coolant_temp_inlet2`, `coolant_temp_outlet2` | °C | Second loop (dg5R) |
| `coolant_delta_t1`, `coolant_delta_t2` | °C | `outlet − inlet`. Set only when both ends are valid |
| `coolant_leak` | 0 / 1 | 1 = leak (debounced) |
| `coolant_level` | 0 / 1 | 1 = level OK (debounced) |
| `coolant_flow_lpm` | L/min | Estimated from the mean pump duty × `max_flow_lpm` × `flow_multiplier` (`pcb_config.yaml`). There is no flow sensor |
| `air_temp`, `air_humit` | °C, %RH | HDC302x, AHT20 or DHT11 |
| `chassis_stabil` | 0 / 1 | 1 = stable. MPU6050, dg5W only |
| `host_stat` | 0 / 1 | 1 while `host_ttl` exists, meaning the host collector is alive |

### Pumps and fans (crawler, control board only)

Indexes are 0-based and physical: pump CH1–4 map to `_0`…`_3`, and fan CH5–12 map to `_0`…`_7`.

| Key | Unit / values | Notes |
|---|---|---|
| `pwm_duty_pump_{i}`, `pwm_duty_fan_{i}` | 0–1000 (= 0–100 %) | Duty read back from the PCB |
| `fan_rpm_{i}` | RPM | Tach Hz × 30. Written only for slots that have ever shown tach pulses |
| `pwm_curve_duty_{source}` | 0–1000 | Duty each fan-curve source asks for (by default `coolant`, `chassis`, `pcie_switch`) |
| `pwm_curve_selected_source` | string | The source with the highest requested duty |
| `comm_status` | `ok` / `timeout` / `disconnected` | PCB Modbus health |
| `comm_consecutive_failures` | count | Failed polls in a row |
| `comm_last_error` | string | Last Modbus error |

### Control (web UI → crawler)

| Key | Values | Notes |
|---|---|---|
| `control_mode` | `auto` / `manual` | `auto` runs the fan curve. Missing means `auto` |
| `manual_pwm_target_pump_{i}` | 0–1000 | Manual mode only. `0` turns the pump off. Any other value is clamped to the pump `[min_duty, max_duty]` |
| `manual_pwm_target_fan_{i}` | 0–1000 | Manual mode only. Not clamped |

### Host telemetry (host)

| Key | Unit | TTL | Notes |
|---|---|---|---|
| `host_ttl` | ms timestamp | 7 s | Heartbeat. `host_stat` is derived from it |
| `cpu_temp_{i}` | °C | – | |
| `cpu_curr_pwr_{i}` | W | – | From IPMI, `lm-sensors` or AMD HSMP, whichever the platform offers |
| `cpu_usage` | % | – | |
| `mem_total`, `mem_usage`, `mem_available` | MB | – | |
| `gpu_name_{i}`, `gpu_temp_{i}`, `gpu_curr_pwr_{i}`, `gpu_max_pwr_{i}`, `gpu_curr_mem_{i}`, `gpu_max_mem_{i}` | °C, W, MiB | 60 s | `nvidia-smi` |
| `npu_name_{i}`, `npu_temp_{i}`, `npu_curr_pwr_{i}`, `npu_curr_mem_{i}`, `npu_max_mem_{i}` | °C, W | 60 s | `furiosa-smi` (dg5R). There is no `npu_max_pwr_*` |
| `nic_{iface}_stat` | 0 / 1 | – | Link up |
| `ib_nic_temp` | °C | – | InfiniBand NIC ASIC (`mget_temp`) |
| `nvme_{i}_name`, `nvme_{i}_temp`, `nvme_count` | °C | 60 s | `lm-sensors` composite temperature |
| `pex_switch_temp_{bus}`, `pex_switch_temp_max` | °C | 15 s | Broadcom PEX89000 PCIe switches |
| `pex_switch_count` | count | none | Board-presence flag for the fan curve. Deleted only when no switch is found |

## Testing without hardware

`test/` writes fake sensor values to Redis so the TFT display, the Web UI and Grafana can be
checked without real sensors or real alarms.

| Script | Scenario |
|---|---|
| `run_normal.py` | Stable: coolant about 35–40 °C, moderate fan and pump duty |
| `run_warning.py` | Elevated temperatures, higher duty |
| `run_critical.py` | High temperatures, maximum duty, **leak detected** |

```bash
cd /home/gadgetini/gadgetini
python3 src/exporter/test/run_normal.py     # or run_warning.py / run_critical.py
```

A run stops `data_crawler.service` (with `sudo`) so real readings do not overwrite the fake ones,
writes the scenario every 2 seconds until **Ctrl+C**, then starts the service again. If the
restart fails, run `sudo systemctl start data_crawler.service`.

The values are defined in `test/scenario.py`; `test/fake_simulator.py` adds small random
variations. To add a key, add it to all three scenarios in `scenario.py` and write it in
`FakeSimulator._write_frame()`.

## Dependencies

```bash
sudo pip3 install --break-system-packages -r src/exporter/requirements.txt
```

Units with the legacy ADS1256 board also need the Waveshare driver, which is not in this repository:

```bash
git clone https://github.com/waveshare/High-Precision-AD-DA-Board-Code \
          /home/gadgetini/High-Precision-AD-DA-Board-Code
```

`legacy/` holds earlier collectors that are no longer installed. They are kept for reference.
