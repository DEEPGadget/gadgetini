# Redis keys

Every component exchanges data through the Redis instance on gadgetini (`localhost:6379`,
db 0). Keys use flat names. The constants for the keys `data_crawler` writes are in
[`src/exporter/redis_keys.py`](../src/exporter/redis_keys.py).

Writers:

- **crawler**: `data_crawler.py` on gadgetini
- **host**: `data_crawler_host.py` on the host server, writing over the USB link
- **web UI**: the Next.js settings UI

`sensor_exporter`, the TFT display and the web UI read these keys.

A key that is **absent** means "no data" (sensor missing, host stopped, TTL expired).
Readers must treat absence as unknown, not as zero.

## Coolant and environment (crawler)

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

## Pumps and fans (crawler, control board only)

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

## Control (web UI → crawler)

| Key | Values | Notes |
|---|---|---|
| `control_mode` | `auto` / `manual` | `auto` runs the fan curve. Missing means `auto` |
| `manual_pwm_target_pump_{i}` | 0–1000 | Manual mode only. `0` turns the pump off. Any other value is clamped to the pump `[min_duty, max_duty]` |
| `manual_pwm_target_fan_{i}` | 0–1000 | Manual mode only. Not clamped |

In auto mode, the fan curve never goes below the `min_duty` of each source in `pcb_config.yaml`.

## Host telemetry (host)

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

`sensor_exporter` exports GPU/NPU index `i` only when `i < gpu_count / npu_count` in
`config.ini` **and** `*_temp_{i}` exists. The exported components are `gpu{i}` / `npu{i}`
(Grafana selector: `component=~"(gpu|npu)[0-9]+"`).
