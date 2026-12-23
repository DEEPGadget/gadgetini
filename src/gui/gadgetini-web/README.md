# Web UI (gadgetini-web)

The settings page of gadgetini, a Next.js app. It runs as `gadgetini_ui.service` on `:3001`, and
`http://<gadgetini-ip>/` (nginx) redirects to it.

![web UI components](../../../docs/images/webui.svg)

`app/page.js` renders `components/settings.js`, one page with a section per feature. Each section
calls an API route under `app/api/`, and each route changes one thing on gadgetini. The UI is in
English and Korean (`app/i18n.js`).

## API routes

| Route | Methods | Reads / writes | Effect |
|---|---|---|---|
| `/api/control/status` | GET | Redis `comm_status`, `control_mode` | Whether the control board answers. Control inputs are locked while it does not |
| `/api/control/mode` | GET, PUT | Redis `control_mode`, `manual_pwm_target_*` | Switch auto / manual. Going to manual copies the current duty, so the fans do not jump. Returns 409 for manual while the control board does not answer |
| `/api/control/pwm` | GET, PUT | Redis `pwm_duty_*`, `manual_pwm_target_*` | Read current duty, set manual pump and fan duty. PUT takes `{pump:[4], fan:[8]}` or a partial `{channels:{"9":55}}` (channels 1-12, duty is an integer percent 0-100, as a JSON number or a digits-only string such as `"60"`; GET returns `pump`, `fan` and `curve.sources[].duty` in percent with one decimal, or `null`; a partial `channels` request returns 409 when another channel's current duty is unknown) |
| `/api/control/fan-curve` | GET, PUT | `src/exporter/pcb_config.yaml` | Edit the fan curve sources. Temperatures (0-100) and duty (percent, 0-100) are JSON integers; GET returns duty in percent with one decimal. PUT takes `{sources:[...]}`; only the sources sent change, and each source may send any non-empty subset of its four values (`min_temp`, `max_temp`, `min_duty`, `max_duty`). A result where min is not below max returns 400. `data_crawler` reloads the file |
| `/api/control/fan-curve/defaults` | GET, POST | `src/exporter/pcb_defaults.yaml` → `pcb_config.yaml` | Reset the fan curve to the default values (duty in percent in the response; replaces the whole source list) |
| `/api/display-config` | GET, POST | `src/display/config.ini` | TFT screens on/off, rotation time, orientation, device counts. POST takes any subset of the keys; only those change. A model or GPU / NPU / CPU count change restarts `data_crawler` and `sensor_exporter` (`restarted` in the response) |
| `/api/server-select` | GET, POST | `src/display/config.ini` `name=` | Server model (`dg5W` / `dg5R`). A real change restarts `data_crawler` and `sensor_exporter` (`restarted` in the response) |
| `/api/grafana/smtp` | GET, PUT, DELETE | `/etc/grafana/grafana.ini` `[smtp]` | Email alert server. Restarts `grafana-server`; the password is never sent back |
| `/api/ip/self` | GET, POST | `nmcli` | Show or change the IPv4 address of `eth0` (DHCP or static). Addresses and netmask (dotted or prefix length) are validated, and `nmcli` runs without a shell |
| `/api/system/status` | GET | Redis, `nmcli`, `systemctl`, `config.ini` | USB link, network, PCB state, host data and services in one JSON. `?part=usb,net,pcb,host,service` returns only those parts |
| `/api/system/status/service/<name>` | GET | `systemctl`, `journalctl` | State and last 20 log lines of one service (`data_crawler`, `sensor_exporter`, `display_pannel`, `gadgetini_ui`, `redis-server`, `prometheus`, `grafana-server`, `nginx`, `usb-gadget-up`). Other names return 404 |

Invalid values return 400 with an `error` message. Unknown top-level keys are ignored; unknown fan curve sources or PWM channels return 400.

Redis is reached through `lib/redis.js` (`REDIS_HOST`, `REDIS_PORT`, default `127.0.0.1:6379`).
The meaning of every key is in [src/exporter](../../exporter/README.md#redis-keys).

`gadgetini_ui.service` has no `User=` line, so the app runs as root. The Grafana restart, `grafana.ini`
and `nmcli` calls depend on that.

## Build and run

```bash
cd /home/gadgetini/gadgetini/src/gui/gadgetini-web
npm ci
npm run build
sudo systemctl restart gadgetini_ui     # runs `npm start -- --port 3001`
```

`npm test` runs the unit tests of the helpers in `app/utils/` (`node --test`, no server needed).

For development, `npm run dev` starts a hot-reloading server. Without the hardware, fill Redis with
the fake scenarios in [`src/exporter/test/`](../../exporter/README.md#testing-without-hardware).

## Files

| Path | Contents |
|---|---|
| `app/page.js`, `app/layout.js` | Page shell, header, language switch |
| `app/components/settings.js` | All settings sections |
| `app/components/EmailAlertCard.js` | Email alert (SMTP) card |
| `app/api/` | API routes (table above) |
| `app/utils/` | Helpers for the routes (with `*.test.mjs` tests): config.ini, control input, fan curve, Grafana SMTP, display config, IP, system status |
| `app/i18n.js` | English and Korean strings |
| `lib/redis.js` | Shared Redis client |
