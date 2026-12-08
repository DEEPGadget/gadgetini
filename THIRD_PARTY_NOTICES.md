# Third-party notices

gadgetini is licensed under the **GNU Lesser General Public License v3.0 or later**
(see [COPYING.LESSER](COPYING.LESSER) and [COPYING](COPYING)).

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
| Pillow | HPND |
| opencv-python | Apache-2.0 |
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
| HTML graphics panel for Grafana (`gapit-htmlgraphics-panel`) | MIT |

## Grafana

Grafana 11.2.2 is used under AGPL-3.0. `src/gui/grafana/common/grafana-config.sh` changes the
installed copy in place: it replaces the product name in the frontend bundle, swaps the logo
files and sets the light theme. Nothing else in Grafana is changed.

Because users reach this modified Grafana over the network, AGPL-3.0 §13 requires that its
source is offered to them. Each dashboard links to this section (**Source code** at the top
right). The corresponding source is:

- Grafana 11.2.2: <https://github.com/grafana/grafana/tree/v11.2.2>
- the changes: [`src/gui/grafana/common/grafana-config.sh`](src/gui/grafana/common/grafana-config.sh)
  and the logo files next to it, in this repository

The Grafana name and logo are trademarks of Grafana Labs.

## Web UI build

The Web UI build includes the Geist and Geist Mono fonts, which `next/font` downloads at build
time. They are licensed under OFL-1.1 (<https://github.com/vercel/geist-font>).

## Software preinstalled on gadgetini units

gadgetini units ship with a Debian 12 (bookworm)-based operating system and the programs above
already installed. The operating system includes software under the GPL, LGPL and other
licenses, among them the Linux kernel (GPL-2.0).

- The license of each installed package is in `/usr/share/doc/<package>/copyright` on the unit.
- Debian package sources are available from <https://sources.debian.org/> and with
  `apt-get source <package>`.
- The kernel source matches the installed `linux-image-*` package and comes from the board
  vendor's package archive.

**Written offer.** For at least three years after the last shipment of a gadgetini unit,
MANYCORESOFT Co., Ltd. will give anyone who asks a complete machine-readable copy of the
corresponding source code of the GPL, LGPL and AGPL software on the unit, for no more than the
cost of providing it. To ask for it, open an issue at
<https://github.com/DEEPGadget/gadgetini/issues>.
