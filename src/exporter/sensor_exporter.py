#!/usr/bin/python3
# -*- coding: utf-8 -*-
# Redis Keys written by gadgetini side / monitored host side.
# Writer column:
#   gadget = gadgetini-side writer — control_board (hw with PCB) or data_crawler.py (legacy).
#            All product lines will be consolidated onto control_board going forward.
#   host   = data_crawler_host.py (the monitored host).
#
# Unconnected channels and unfitted sensors have no key at all (writer skips the SET) →
# automatically excluded by the exporter's `client.exists()` / `client.keys()` gates.
# The table lists "all possible keys".
# Diagnostic helper key: comm_consecutive_failures(count) — SET by control_board.
#
# ===============================================================================
# MACHINE: dg5R
# ===============================================================================
#   Key                     Unit         Writer   Description
# ===============================================================================
#   coolant_temp_inlet1     °C           gadget   inlet  temp ch1 (ADC2)
#   coolant_temp_inlet2     °C           gadget   inlet  temp ch2 (ADC5)
#   coolant_temp_outlet1    °C           gadget   outlet temp ch1 (ADC3)
#   coolant_temp_outlet2    °C           gadget   outlet temp ch2 (ADC4)
#   coolant_delta_t1        °C           gadget   ΔT = outlet1 - inlet1
#   coolant_delta_t2        °C           gadget   ΔT = outlet2 - inlet2
#   coolant_leak            0/1 bool     gadget   leak detected (1=Leak)
#   coolant_level           0/1 bool     gadget   coolant level (1=OK)
#   air_temp                °C           gadget   internal air temp (DHT11)
#   air_humit               %RH          gadget   internal air humidity
#   coolant_flow_lpm        L/min        gadget   flow estimated from pump
#                                                   duty
#   fan_rpm_{0~N-1}         rpm          gadget   per-fan tach RPM
#   pwm_duty_pump_{0~N-1}   0.1%         gadget   pump PWM duty (HR 0~3)
#   pwm_duty_fan_{0~N-1}    0.1%         gadget   fan PWM duty (HR 4~11)
#   comm_status             enum         gadget   ok/timeout/disconnected
#   gpu_name_{0~7}          string       host     GPU model name
#   gpu_temp_{0~7}          °C           host     GPU temperature
#   gpu_curr_pwr_{0~7}      W            host     GPU current power
#   gpu_max_pwr_{0~7}       W            host     GPU power limit
#   gpu_curr_mem_{0~7}      MiB          host     GPU VRAM used
#   gpu_max_mem_{0~7}       MiB          host     GPU VRAM total
#   npu_name_{0~7}          string       host     NPU arch (furiosa-smi)
#   npu_temp_{0~7}          °C           host     NPU temperature
#   npu_curr_pwr_{0~7}      W            host     NPU current power
#   npu_curr_mem_{0~7}      MiB          host     NPU memory used
#   npu_max_mem_{0~7}       MiB          host     NPU memory total
#   cpu_usage               %            host     total CPU usage
#   cpu_temp_{0~1}          °C           host     CPU package temp/socket
#   cpu_curr_pwr_{0~1}      W            host     CPU power/socket (IPMI)
#   mem_total               GiB          host     total system memory
#   mem_usage               GiB          host     memory in use
#   mem_available           GiB          host     memory available
#   nic_{ifname}_stat       0/1 bool     host     NIC link (1=UP)
#   ib_nic_temp             °C           host     IB NIC ASIC temp (opt.)
#   pex_switch_temp_{bus}   °C           host     PCIe switch hottest sensor,
#                                                   per upstream bus (TTL 15s)
#   pex_switch_temp_max     °C           host     hottest of all switches; absent
#                                                   if any switch failed to read
#   pex_switch_count        count        host     switches detected (no TTL);
#                                                   absent = no switch board
#   host_stat               0/1 bool     gadget   host online (1=online)
#   host_ttl                ms epoch     host     TTL key; expires in 5s
# ===============================================================================
#
# ===============================================================================
# MACHINE: dg5W
# ===============================================================================
#   Key                     Unit         Writer   Description
# ===============================================================================
#   coolant_temp_inlet1     °C           gadget   inlet  temp ch1 (ADC4)
#   coolant_temp_outlet1    °C           gadget   outlet temp ch1 (ADC5,
#                                                   omitted on older units)
#   coolant_delta_t1        °C           gadget   ΔT = outlet1 - inlet1
#                                                   (omitted if outlet abs.)
#   coolant_leak            0/1 bool     gadget   leak detected (1=Leak)
#   coolant_level           0/1 bool     gadget   coolant level (1=OK)
#   air_temp                °C           gadget   internal air temp (DHT11)
#   air_humit               %RH          gadget   internal air humidity
#   chassis_stabil          0/1 bool     gadget   chassis stable (MPU6050)
#   coolant_flow_lpm        L/min        gadget   flow estimated from pump
#                                                   duty
#   fan_rpm_{0~N-1}         rpm          gadget   per-fan tach RPM
#   pwm_duty_pump_{0~N-1}   0.1%         gadget   pump PWM duty (HR 0~3)
#   pwm_duty_fan_{0~N-1}    0.1%         gadget   fan PWM duty (HR 4~11)
#   comm_status             enum         gadget   ok/timeout/disconnected
#   gpu_name_{0~7}          string       host     GPU model name
#   gpu_temp_{0~7}          °C           host     GPU temperature
#   gpu_curr_pwr_{0~7}      W            host     GPU current power
#   gpu_max_pwr_{0~7}       W            host     GPU power limit
#   gpu_curr_mem_{0~7}      MiB          host     GPU VRAM used
#   gpu_max_mem_{0~7}       MiB          host     GPU VRAM total
#   npu_name_{0~7}          string       host     NPU arch (furiosa-smi)
#   npu_temp_{0~7}          °C           host     NPU temperature
#   npu_curr_pwr_{0~7}      W            host     NPU current power
#   npu_curr_mem_{0~7}      MiB          host     NPU memory used
#   npu_max_mem_{0~7}       MiB          host     NPU memory total
#   cpu_usage               %            host     total CPU usage
#   cpu_temp_{0~1}          °C           host     CPU package temp/socket
#   cpu_curr_pwr_{0~1}      W            host     CPU power/socket (IPMI)
#   mem_total               GiB          host     total system memory
#   mem_usage               GiB          host     memory in use
#   mem_available           GiB          host     memory available
#   nic_{ifname}_stat       0/1 bool     host     NIC link (1=UP)
#   ib_nic_temp             °C           host     IB NIC ASIC temp (opt.)
#   host_stat               0/1 bool     gadget   host online (1=online)
#   host_ttl                ms epoch     host     TTL key; expires in 5s
# ===============================================================================

import time
import os
from prometheus_client import start_http_server, CollectorRegistry
from prometheus_client.core import GaugeMetricFamily
import redis
from machine_config import MACHINE, MACHINE_LABEL, COOLANT_CHANNELS, GPU_COUNT, NPU_COUNT, CPU_COUNT

REDIS_HOST = os.environ.get("GADGETINI_REDIS_HOST", "localhost")
REDIS_PORT = int(os.environ.get("GADGETINI_REDIS_PORT", "6379"))
REDIS_DB = int(os.environ.get("GADGETINI_REDIS_DB", "0"))
client = redis.StrictRedis(host=REDIS_HOST, port=REDIS_PORT, db=REDIS_DB, decode_responses=True)

CHANNELS = COOLANT_CHANNELS.get(MACHINE, {})


def get_float(key, default=0.0):
    try:
        v = client.get(key)
        return float(v) if v is not None else default
    except:
        return default


def get_int(key, default=0):
    try:
        v = client.get(key)
        return int(v) if v is not None else default
    except:
        return default


def add_processor_metrics(g, srv, prefix, count):
    """Export {prefix}_* host keys as component "{prefix}{i}" for i < count
    (config.ini gpu_count / npu_count). An index whose temperature key is absent
    (chip not present, or its TTL expired) is skipped rather than exported as 0;
    power_limit / memory_* are emitted only when the host provides them."""
    for i in range(count):
        if not client.exists(f"{prefix}_temp_{i}"):
            continue
        name = (client.get(f"{prefix}_name_{i}") or f"{prefix.upper()}{i}").strip()
        extra = (name.replace(" ", "_").replace("/", "-")
                     .replace(",", "").replace("(", "").replace(")", ""))
        comp = f"{prefix}{i}"
        g.add_metric([srv, comp, "temperature",   "°C", extra], get_float(f"{prefix}_temp_{i}"))
        g.add_metric([srv, comp, "power_current", "W",  extra], get_float(f"{prefix}_curr_pwr_{i}"))
        if client.exists(f"{prefix}_max_pwr_{i}"):
            g.add_metric([srv, comp, "power_limit", "W", extra], get_float(f"{prefix}_max_pwr_{i}"))
        if client.exists(f"{prefix}_max_mem_{i}"):
            mem_used  = get_float(f"{prefix}_curr_mem_{i}")
            mem_total = get_float(f"{prefix}_max_mem_{i}")
            mem_pct   = (mem_used / mem_total * 100) if mem_total > 0 else 0.0
            g.add_metric([srv, comp, "memory_used",      "MiB", extra], mem_used)
            g.add_metric([srv, comp, "memory_total",     "MiB", extra], mem_total)
            g.add_metric([srv, comp, "memory_available", "%",   extra], mem_pct)


class DLCCollector:
    def collect(self):
        g = GaugeMetricFamily(
            "dlc_system_sensor",
            "DeepGadget DLC server sensors & telemetry",
            labels=["server", "component", "metric", "unit", "extra"]
        )
        srv = MACHINE_LABEL

        # Cooling - leak & level
        g.add_metric([srv, "cooling", "leak_detected", "bool", ""], get_int("coolant_leak"))
        g.add_metric([srv, "cooling", "level_full",    "bool", ""], get_int("coolant_level"))

        # Cooling temperatures: only expose channels whose Redis key is currently present.
        # data_crawler deletes the key when the NTC reads as disconnected, so older units
        # with no outlet wiring naturally drop out of the metric set.
        for name in CHANNELS:
            key = f"coolant_temp_{name}"
            if client.exists(key):
                g.add_metric([srv, "cooling", f"{name}_temp", "°C", ""], get_float(key))

        # delta_t is written by the crawler only when the inlet+outlet pair is present
        if client.exists("coolant_delta_t1"):
            g.add_metric([srv, "cooling", "delta_t1", "°C", ""], get_float("coolant_delta_t1"))
        if client.exists("coolant_delta_t2"):
            g.add_metric([srv, "cooling", "delta_t2", "°C", ""], get_float("coolant_delta_t2"))

        # Chassis stability (dg5W only)
        if MACHINE == 'dg5W':
            g.add_metric([srv, "chassis", "stability", "bool", ""], get_int("chassis_stabil"))

        # Coolant flow (control_board SETs an estimate based on pump duty)
        if client.exists("coolant_flow_lpm"):
            g.add_metric([srv, "cooling", "coolant_flow", "L/min", ""], get_float("coolant_flow_lpm"))
        # Fan tach RPM (PCBDriver.poll reads pulse freq IR 13~24 and SETs; idx = wiring order)
        for fan_key in sorted(client.keys("fan_rpm_*")):
            idx = fan_key.split("_")[-1]
            g.add_metric([srv, "cooling", "fan_rpm", "rpm", idx], get_int(fan_key))

        # PWM duty readback (control_board polling reads HR 0~11 and SETs, 0~1000 = 0~100.0%)
        for duty_key in sorted(client.keys("pwm_duty_pump_*")):
            idx = duty_key.split("_")[-1]
            g.add_metric([srv, "cooling", "pump_pwm_duty", "0.1%", idx], get_int(duty_key))
        for duty_key in sorted(client.keys("pwm_duty_fan_*")):
            idx = duty_key.split("_")[-1]
            g.add_metric([srv, "cooling", "fan_pwm_duty", "0.1%", idx], get_int(duty_key))

        # control_board ↔ PCB Modbus communication status (1=ok, 0=timeout/disconnected)
        if client.exists("comm_status"):
            comm_ok = 1 if (client.get("comm_status") == "ok") else 0
            g.add_metric([srv, "control_board", "comm_online", "1=ok", ""], comm_ok)
            g.add_metric([srv, "control_board", "comm_consecutive_failures", "count", ""],
                         get_int("comm_consecutive_failures"))

        # Environment
        g.add_metric([srv, "environment", "air_temp",     "°C",  ""], get_float("air_temp"))
        g.add_metric([srv, "environment", "air_humidity", "%RH", ""], get_float("air_humit"))

        # AI processors (GPU: nvidia-smi, NPU: furiosa-smi)
        add_processor_metrics(g, srv, "gpu", GPU_COUNT)
        add_processor_metrics(g, srv, "npu", NPU_COUNT)

        # CPU
        g.add_metric([srv, "cpu", "usage_total", "%", ""], get_float("cpu_usage"))
        for i in range(CPU_COUNT):
            g.add_metric([srv, f"cpu{i}", "temperature", "°C", ""], get_float(f"cpu_temp_{i}"))
            g.add_metric([srv, f"cpu{i}", "power",       "W",  ""], get_float(f"cpu_curr_pwr_{i}"))

        # Memory
        g.add_metric([srv, "memory", "total",     "GiB", ""], get_float("mem_total"))
        g.add_metric([srv, "memory", "available", "GiB", ""], get_float("mem_available"))
        g.add_metric([srv, "memory", "usage",     "GiB", ""], get_float("mem_usage"))

        # Network
        seen_nics = set()
        for key in client.keys("nic_*_stat"):
            if not key.startswith("nic_") or not key.endswith("_stat"):
                continue
            nic = key[4:-5]
            if nic in seen_nics:
                continue
            seen_nics.add(nic)
            g.add_metric([srv, "network", "link_status", "1=up", nic], get_int(key))

        # IB
        if client.exists("ib_nic_temp"):
            g.add_metric([srv, "ib", "temperature", "°C", ""], get_float("ib_nic_temp"))

        # PCIe switch (Broadcom PEX89000, dg5R) — hottest sensor per switch, keyed by
        # upstream bus; keys carry a TTL, so a stopped host drops them from the set.
        for sw_key in sorted(client.keys("pex_switch_temp_*")):
            bus = sw_key[len("pex_switch_temp_"):]
            if bus == "max":
                continue
            g.add_metric([srv, "pcie_switch", "temperature", "°C", bus], get_float(sw_key))
        if client.exists("pex_switch_temp_max"):
            g.add_metric([srv, "pcie_switch", "temperature_max", "°C", ""],
                         get_float("pex_switch_temp_max"))

        # NVMe storage
        # Export whatever current nvme_*_temp keys exist. Do not gate on host_ttl:
        # on this deployment host_stat/host_ttl can be absent or unsynced while
        # host metrics are still present. Staleness is handled by TTL on nvme_* keys.
        nvme_temp_keys = []
        for nvme_key in client.keys("nvme_*_temp"):
            parts = nvme_key.split("_")
            if len(parts) == 3 and parts[0] == "nvme" and parts[1].isdigit() and parts[2] == "temp":
                nvme_temp_keys.append((int(parts[1]), nvme_key))

        for i, nvme_key in sorted(nvme_temp_keys):
            nvme_name = client.get(f"nvme_{i}_name") or f"nvme{i}"
            g.add_metric([srv, "storage", "nvme_temperature", "°C", nvme_name], get_float(nvme_key))

        # Host
        host_online = 1 if client.exists("host_ttl") else get_int("host_stat")
        g.add_metric([srv, "system", "host_online", "1=yes", ""], host_online)

        yield g


if __name__ == "__main__":
    registry = CollectorRegistry()
    registry.register(DLCCollector())
    port = 9003
    start_http_server(port, registry=registry)
    print(f"DLC sensor exporter listening on :{port}")
    while True:
        time.sleep(2.5)

