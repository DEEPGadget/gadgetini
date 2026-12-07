# TFT display

`src/display/` drives the 1.9" ST7789 TFT (320×170) on the front of the chassis. It
reads sensor values from Redis and cycles through a set of screens, called **viewers**.
Each screen shows a live graph and the current values. A full-screen warning takes over
when a coolant leak is detected.

Which sensors and viewers exist is defined per server model in a **profile**
(`profiles/<model>.json`). Which viewers rotate, and the screen orientation, are set in
`config.ini`.

## How it runs

```
display_main.py
 └─ DisplayManager                      (display_manager.py)
     ├─ reads config.ini                [PRODUCT] model + counts, [DISPLAY] options
     ├─ loads profiles/<model>.py       → create_sensors(), create_viewers()
     ├─ sensor thread                   every frame (1/FPS): SensorData.sensor_data_collector()
     └─ render thread
         ├─ moves queued samples into each sensor's graph buffer
         ├─ HistoryStore.accumulate()   10-minute peaks for the 24 h graphs
         ├─ _check_leak()               coolant_leak = 1 for 5 s → LeakAlertViewer
         ├─ update_info()               re-reads config.ini (orientation, on/off, IP)
         ├─ set_next_viewer()           every rotation_sec seconds
         └─ viewer.draw()               renders the frame to the LCD
```

`display_logo.service` shows the boot splash (`splash_logo.py`).
`display_pannel.service` then runs `display_main.py` from `src/display/`.

## Files

| File | Role |
|---|---|
| `display_main.py`, `display_manager.py` | Entry point, sensor and render threads, viewer rotation |
| `config.py` | Constants: `GRAPH_SIZE` = 145, `FPS` = 15, font paths, debug flags |
| `config.ini` | Runtime settings (model, orientation, enabled viewers) |
| `sensor_data.py` | `SensorData`: reads one value from Redis, keeps the graph buffer, maps value to colour |
| `history_store.py` | `HistoryStore`: 24 h history saved in `history.json` (144 × 10-minute peaks) |
| `profile_loader.py` | Builds sensors and viewers from a JSON profile |
| `base_viewer.py` | `BaseViewer`: shared layout helpers (boxes, title, footer, graph scaling) |
| `viewer.py`, `multi_viewer.py`, `dual_sensor_viewer.py`, `coolant_detail_viewer.py`, `temp_util_viewer.py`, `daily_viewer.py`, `nvme_viewer.py` | Viewer classes, listed below |
| `leak_alert_viewer.py` | Full-screen leak warning |
| `draw_utils.py` | Text alignment, graph drawing, font cache |
| `virtual_lcd.py` | OpenCV window that stands in for the LCD during development |
| `gadgetini_manager.py` | Terminal UI (curses) for editing `config.ini` and profiles on gadgetini |
| `profiles/` | One profile per model: `<model>.py`, `<model>.json`, `<model>_default.json` |
| `fonts/` | JetBrains Mono and JetBrains Mono Nerd Font (OFL-1.1) |

## Screen layout

Most viewers use two square boxes of `GRAPH_SIZE` (145 px): a graph box and a data box.

```
horizontal (320 x 170)                      vertical (170 x 320)

+-----------------+   +-----------------+   +-----------------+
|                 |   |  Title          |   |                 |
|   graph box     |   |  values         |   |   graph box     |
|   145 x 145     |   |  145 x 145      |   |   145 x 145     |
|                 |   |  IP      ver    |   |                 |
+-----------------+   +-----------------+   +-----------------+
                                            |  Title          |
                                            |  values         |
                                            |  145 x 145      |
                                            |  IP      ver    |
                                            +-----------------+
```

The footer of the data box shows gadgetini's IP address and the `version` string from `config.ini`.

## Viewers

| Class | Shows | Main parameters |
|---|---|---|
| `SensorViewer` | One sensor: filled graph, large value, optional one or two sub-values | `title`, `sensor_key`, `sub1_key`, `sub2_key`, `fixed_min`, `fixed_max`, `sub1_autoscale`, `sub2_autoscale` |
| `MultiSensorViewer` | Several sensors on one graph, plus a value list | `title`, `sensor_keys`, `colors`, `labels` |
| `DualSensorViewer` | Two independent graph panels, optional status badges (for example coolant level) | `panels`, `status_badges` |
| `CoolantDetailViewer` | Inlet/outlet graph and ΔT per coolant loop | `loops` (each with `title`, `sensor_keys`, `delta_key`, `colors`, `labels`) |
| `TempUtilViewer` | Temperatures on the left, utilisation or power on the right, shared legend | `temp_title`, `util_title`, `sensor_keys`, `util_keys`, `colors`, `labels` |
| `DailyViewer` | 24 h history from `HistoryStore` | `title`, `sensor_keys`, `colors`, `labels` |
| `NvmeViewer` | NVMe temperatures, paged 8 at a time | `title`, `sensor_keys`, `colors`, `labels` |
| `LeakAlertViewer` | Blinking full-screen "COOLANT LEAK DETECTED". Not part of the rotation | – |

The leak screen appears when `leak=on` in `config.ini` and `coolant_leak` has been `1` for
5 seconds. It stays on top of the rotation until the leak clears.

## Profiles

`config.ini` `[PRODUCT] name=<model>` selects `profiles/<model>.py`. That module must
provide four functions:

```python
create_sensors(redis, config=None)   # -> dict[str, SensorData]
create_viewers(config=None)          # -> list[(config_key, viewer)]
create_fallback_sensors(redis)       # minimal set used if the profile fails to load
create_fallback_viewers()
```

The shipped models (`dg5W`, `dg5R`) implement the first two by loading `<model>.json`
through `profile_loader.py`. `<model>_default.json` is the factory copy that
`gadgetini_manager.py` restores from.

### JSON profile format

```json
{
  "color_palettes": { "GPU_COLORS": [[255, 60, 60], [255, 160, 0]] },
  "sensors":          [ ... ],
  "sensor_templates": [ ... ],
  "viewers":          [ ... ]
}
```

A **sensor** reads one value from Redis:

```json
{
  "key": "coolant_inlet1",
  "title": "Coolant Inlet(1)",
  "unit": "°C",
  "min": 0, "max": 100,
  "read_rate": 1,
  "redis_key": "coolant_temp_inlet1",
  "host_data": "0",
  "icon": "0xf0510",
  "label": "IN1"
}
```

- Use exactly one data source:
  - `redis_key`: a single key
  - `redis_keys`: the maximum of several keys
  - `formula`: an expression over `r`, the Redis client
- `min` and `max` set the colour gradient, from blue at `min` to red at `max`.
- `read_rate` is in display frames: `1` reads every frame, which is 15 times a second.
- `host_data: "1"` collects the sensor only while the host link is up.
- `icon` is a Nerd Font code point.

A **sensor template** works the same way, but has a `count` that names a `[PRODUCT]`
entry such as `gpu_count`. `{i}` in its fields is replaced by 0 … count−1:

```json
{ "key": "gpu_temp_{i}", "count": "gpu_count", "title": "GPU{i} Temp", "unit": "°C",
  "min": 10, "max": 120, "redis_key": "gpu_temp_{i}", "host_data": "1", "label": "G{i}" }
```

A **viewer** names a class and its parameters. Its `key` must match an on/off entry in
`config.ini` `[DISPLAY]`.

```json
{
  "key": "coolant",
  "type": "MultiSensorViewer",
  "params": {
    "title": "Coolant Overview",
    "sensor_keys": ["coolant_inlet1", "coolant_outlet1"],
    "colors": [[0, 200, 255], [255, 140, 0]],
    "labels": ["IN1", "OUT1"]
  }
}
```

A viewer can repeat per device instead. Use `expand` with a single count key, or
`expand_groups` to put several device kinds on one screen. In each group, every `{i}`
string becomes a list with `count` entries, and the groups' lists are joined in order.
For example, dg5R shows GPUs and NPUs together:

```json
{
  "key": "gpu",
  "type": "TempUtilViewer",
  "expand_groups": [
    { "count": "gpu_count", "params": { "sensor_keys": "gpu_temp_{i}", "util_keys": "gpu_power_{i}", "labels": "G{i}" } },
    { "count": "npu_count", "params": { "sensor_keys": "npu_temp_{i}", "util_keys": "npu_power_{i}", "labels": "N{i}" } }
  ],
  "params": { "temp_title": "AI Proc Temp", "util_title": "AI Proc Power", "colors": "$GPU_COLORS" }
}
```

- `"$NAME"` refers to an entry in `color_palettes`.
- `type` must be a class registered in `VIEWER_CLASSES` in `profile_loader.py`.

## config.ini

```ini
[PRODUCT]
# profile to load: dg5W or dg5R
name=dg5W
# shown in the display footer
version=gadgetini v1.0.0
redis_host=localhost
redis_port=6379
# device counts, used by sensor_templates / expand
gpu_count=4
npu_count=0
cpu_count=1
fan_count=8
nvme_count=2

[DISPLAY]
# horizontal | vertical
orientation=horizontal
# off = blank screen
display=on
# seconds per viewer
rotation_sec=3
# leak warning screen
leak=on
# one on/off entry per viewer key
coolant=on
gpu=on
```

Comments must be on their own line. An inline `; comment` would become part of the value.

The display re-reads this file while it runs, so on/off and orientation changes apply
without a restart. The web UI and `gadgetini_manager.py` both edit this file.

## Common changes

- **Add a viewer**: add an entry to `viewers` in `profiles/<model>.json`, then add
  `<key>=on` to `[DISPLAY]`.
- **Remove a viewer**: remove its entry from the JSON and its line from `config.ini`.
- **Add a sensor**: add it to `sensors` (or `sensor_templates`) and reference its `key`
  from a viewer.
- **Remove a sensor**: also remove every reference to it (`sensor_key`, `sensor_keys`,
  `sub1_key`, `delta_key`, …) and from `create_fallback_sensors()`.
- **Add a model**: copy an existing `<model>.py` / `<model>.json` pair and set
  `name=<model>` in `config.ini`.
- **Write a new viewer class**: subclass `BaseViewer` and implement
  `draw(self, draw, disp_manager, frame)`. Use `_setup()`, `_boxes()`,
  `_normalize()`, `_draw_title()` and `_draw_footer()` for the standard layout, and
  return early when no data has arrived yet. Then register the class in `VIEWER_CLASSES`.

## Development without hardware

In `config.py`:

```python
USE_VIRTUAL_LCD = True    # render to an OpenCV window instead of the LCD
USE_REAL_DATA = False     # random values instead of Redis
DEBUG = 1                 # draw layout boxes
```

```bash
cd /home/gadgetini/gadgetini/src/display
python3 display_main.py
```

## Icons

Icons are Nerd Font code points. Write them as `"0x…"` in JSON and `"\U000f…"` in Python.

| Code point | Use |
|---|---|
| `0xf0510` | Temperature |
| `0xf058e` | Humidity |
| `0xf0ee0` | CPU |
| `0xf035b` | Memory |
| `0xf140b` | Power |

Browse the full set at [nerdfonts.com/cheat-sheet](https://www.nerdfonts.com/cheat-sheet).
