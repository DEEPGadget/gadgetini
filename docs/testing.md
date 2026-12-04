# Testing with fake sensor data

[`src/exporter/test/`](../src/exporter/test/) writes fake sensor values to Redis. Use it to
check the TFT display, the web UI and the Grafana dashboards without real hardware or real
alarm conditions.

## Scenarios

| Script | Scenario |
|---|---|
| `run_normal.py` | Stable operation: coolant about 35–40 °C, moderate fan and pump duty |
| `run_warning.py` | Elevated temperatures, higher duty |
| `run_critical.py` | High temperatures, maximum duty, **leak detected** |

The values are defined in `scenario.py`. `fake_simulator.py` adds small random variations to
them.

## Running

```bash
cd /home/gadgetini/gadgetini
python3 src/exporter/test/run_normal.py     # or run_warning.py / run_critical.py
```

Each run does three things:

1. Stops `data_crawler.service` (with `sudo`) so real readings do not overwrite the fake ones.
2. Writes the scenario to Redis every 2 seconds until you press **Ctrl+C**.
3. Starts `data_crawler.service` again. If the restart fails, run
   `sudo systemctl start data_crawler.service` yourself.

While the scenario runs, you can watch the values:

```bash
redis-cli mget coolant_temp_inlet1 coolant_leak pwm_duty_fan_0
redis-cli monitor
```

The keys written are the coolant temperatures, flow, leak, level, air temperature and
humidity, chassis stability, pump and fan PWM duty, and fan RPM. See
[redis-keys.md](redis-keys.md).

## Adding a key

1. Add the value to all three scenarios in `scenario.py`. If it should vary, add its range
   under `variation`.
2. Write it in `FakeSimulator._write_frame()` in `fake_simulator.py`.

The `run_*.py` scripts and `_common.py` do not need to change.
