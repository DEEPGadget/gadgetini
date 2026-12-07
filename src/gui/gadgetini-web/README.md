# Web UI (gadgetini-web)

The settings page of gadgetini, a Next.js app. It runs as `gadgetini_ui.service` on `:3001`, and
nginx serves it at `http://<gadgetini-ip>/`. The page has no login, so keep gadgetini on a trusted
management network.

![web UI components](images/webui.svg)

`app/page.js` renders `components/settings.js`, one page with a section per feature. Each section
calls an API route under `app/api/`, and each route changes one thing on gadgetini. The UI is in
English and Korean (`app/i18n.js`).

## API routes

| Route | Methods | Reads / writes | Effect |
|---|---|---|---|
| `/api/control/status` | GET | Redis `comm_status`, `control_mode` | Whether the control board answers. Control inputs are locked while it does not |
| `/api/control/mode` | GET, PUT | Redis `control_mode`, `manual_pwm_target_*` | Switch auto / manual. Going to manual copies the current duty, so the fans do not jump |
| `/api/control/pwm` | GET, PUT | Redis `pwm_duty_*`, `manual_pwm_target_*` | Read current duty, set manual pump and fan duty |
| `/api/control/fan-curve` | GET, PUT | `src/exporter/pcb_config.yaml` | Edit the fan curve sources. `data_crawler` reloads the file |
| `/api/control/fan-curve/defaults` | GET, POST | `src/exporter/pcb_defaults.yaml` → `pcb_config.yaml` | Reset the fan curve to the factory values |
| `/api/display-config` | GET, POST | `src/display/config.ini` | TFT screens on/off, rotation time, orientation, device counts |
| `/api/server-select` | GET, POST | `src/display/config.ini` `name=` | Server model (dg5W / dg5R) |
| `/api/grafana/smtp` | GET, PUT, DELETE | `/etc/grafana/grafana.ini` `[smtp]` | Email alert server. Restarts `grafana-server`; the password is never sent back |
| `/api/ip/self` | GET, POST | `nmcli` | Show or change the IPv4 address of `eth0` (DHCP or static) |
| `/api/system/reboot` | POST | `systemctl reboot` | Reboot gadgetini |

Redis is reached through `lib/redis.js` (`REDIS_HOST`, `REDIS_PORT`, default `127.0.0.1:6379`).
The meaning of every key is in [docs/redis-keys.md](../../../docs/redis-keys.md).

`gadgetini_ui.service` has no `User=` line, so the app runs as root. The reboot, Grafana restart,
`grafana.ini` and `nmcli` calls depend on that.

## Build and run

```bash
cd /home/gadgetini/gadgetini/src/gui/gadgetini-web
npm ci
npm run build
sudo systemctl restart gadgetini_ui     # runs `npm start -- --port 3001`
```

For development, `npm run dev` starts a hot-reloading server. Without the hardware, fill Redis with
the fake scenarios in [`src/exporter/test/`](../../exporter/README.md#testing-without-hardware).

## Files

| Path | Contents |
|---|---|
| `app/page.js`, `app/layout.js` | Page shell, header, reboot button |
| `app/components/settings.js` | All settings sections |
| `app/components/EmailAlertCard.js` | Email alert (SMTP) card |
| `app/api/` | API routes (table above) |
| `app/utils/` | Helpers for the routes: fan curve, Grafana SMTP, display config, IP |
| `app/i18n.js` | English and Korean strings |
| `lib/redis.js` | Shared Redis client |

`components/cluster.js`, `components/DisplayConfigModal.js` and the routes `/api/node` and
`/api/nodelist` (SQLite in `database/`) belong to the multi-node view and are not used by the
settings page.
