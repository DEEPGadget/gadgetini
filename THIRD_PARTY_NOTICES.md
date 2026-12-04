# Third-party notices

gadgetini is licensed under the **GNU Lesser General Public License v3.0 or later**
(see [COPYING.LESSER](COPYING.LESSER) and [COPYING](COPYING)).

The project license was chosen to match the most restrictive license among the libraries
gadgetini uses. The most restrictive one is **LGPL-3.0-or-later**: the `libvips` binary
that `sharp` brings in for Next.js image handling.

This file lists the third-party software gadgetini uses or redistributes. Each component
keeps its own license. The license text for each one comes with the package, so it is not
copied here. The exception is the fonts, which are stored in this repository.

## Redistributed in this repository

| Component | Location | License |
|---|---|---|
| JetBrains Mono 2.304 | `src/display/fonts/JetBrainsMono-*.ttf` | OFL-1.1 ([OFL.txt](src/display/fonts/OFL.txt)) |
| JetBrains Mono Nerd Font (Nerd Fonts 3.4.0) | `src/display/fonts/JetBrainsMonoNerdFont-*.ttf` | OFL-1.1 ([OFL.txt](src/display/fonts/OFL.txt)) |

## Python packages (installed with pip or apt, not stored in this repository)

| Package | License |
|---|---|
| redis | MIT |
| prometheus-client | Apache-2.0 |
| pymodbus | BSD-3-Clause |
| pyserial, pyserial-asyncio | BSD-3-Clause |
| PyYAML | MIT |
| jsons, typish | MIT |
| rich | MIT |
| numpy | BSD-3-Clause |
| psutil | BSD-3-Clause |
| requests | Apache-2.0 |
| Pillow | HPND |
| opencv-python | Apache-2.0 |
| matplotlib | PSF-based (matplotlib license) |
| Adafruit-Blinka, adafruit-circuitpython-* (rgb-display, st7789, dht, hdc302x, ahtx0) | MIT |
| RPi.GPIO | MIT |
| lgpio | Unlicense |
| spidev, smbus2 | MIT |
| mpu6050-raspberrypi | MIT |

## Node.js packages (web UI, installed with `npm install`)

Direct dependencies are `next`, `react`, `react-dom`, `@headlessui/react`,
`@heroicons/react`, `ioredis`, `js-yaml`, `better-sqlite3`, `mysql2` and `ssh2`.
All of them use the MIT license.

The packages installed with them, including transitive ones, use MIT, ISC, Apache-2.0,
BSD-2/3-Clause, BlueOak-1.0.0, 0BSD, CC0-1.0, CC-BY-4.0 and Unlicense, plus these
exceptions:

| Package | License | Note |
|---|---|---|
| `@img/sharp-libvips-*` | LGPL-3.0-or-later | Optional dependency of `next` (via `sharp`). Prebuilt shared library that `sharp` loads at run time. |
| `axe-core` | MPL-2.0 | Development only (`eslint-config-next`). Not part of the production build. |

To list every installed package and its license:

```bash
cd src/gui/gadgetini-web && npx --yes license-checker --summary
```

## Separate programs gadgetini runs with

gadgetini does not include or link these programs. They are installed separately and run
next to it:

| Program | License |
|---|---|
| Redis server (Debian 12 package) | BSD-3-Clause |
| Prometheus | Apache-2.0 |
| Grafana | AGPL-3.0 |
| nginx | BSD-2-Clause |
| Node.js | MIT |

> **Grafana note.** `src/gui/grafana/common/grafana-config.sh` changes an installed Grafana
> in place: it replaces the title strings in the frontend bundle and swaps the logo files.
> Under AGPL-3.0 §13, if users reach that modified Grafana over a network, they must be
> offered its corresponding source. Also follow Grafana Labs' trademark guidelines for the
> Grafana name and logo.
