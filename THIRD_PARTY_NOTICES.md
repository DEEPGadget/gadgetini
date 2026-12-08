# Third-party notices

gadgetini is licensed under the **GNU Lesser General Public License v3.0 or later**
(see [COPYING.LESSER](COPYING.LESSER) and [COPYING](COPYING)).

This file lists the third-party software that gadgetini contains, installs or runs with. Each
component keeps its own license. Packages bring their license text with them, so it is not
copied here.

**Contents:** [In this repository](#in-this-repository) ·
[Installed by the install scripts](#installed-by-the-install-scripts) ·
[Programs gadgetini runs with](#programs-gadgetini-runs-with) · [Grafana](#grafana) ·
[Software preinstalled on gadgetini units](#software-preinstalled-on-gadgetini-units)

## In this repository

The fonts are the only third-party files stored in this repository.

| Component | Location | License |
|---|---|---|
| JetBrains Mono 2.304 | `src/display/fonts/JetBrainsMono-*.ttf` | OFL-1.1 ([OFL.txt](src/display/fonts/OFL.txt)) |
| JetBrains Mono Nerd Font (Nerd Fonts 3.4.0) | `src/display/fonts/JetBrainsMonoNerdFont-*.ttf` | OFL-1.1 ([OFL.txt](src/display/fonts/OFL.txt)) |

## Installed by the install scripts

### Python packages

Direct dependencies from `src/exporter/requirements.txt` and `src/display/requirements.txt`,
installed with pip. The packages they pull in use MIT, BSD or similar permissive licenses.

| Package | License |
|---|---|
| redis | MIT |
| prometheus-client | Apache-2.0 |
| pymodbus | BSD-3-Clause |
| pyserial | BSD-3-Clause |
| PyYAML | MIT |
| jsons | MIT |
| rich | MIT |
| numpy | BSD-3-Clause |
| Pillow | HPND |
| opencv-python | Apache-2.0 |
| Adafruit-Blinka, adafruit-circuitpython-* (rgb-display, dht, hdc302x, ahtx0) | MIT |
| RPi.GPIO | MIT |
| spidev | MIT |
| mpu6050-raspberrypi | MIT |

On the host, `src/configure/host/install.sh` installs only `redis` (MIT).

### Node.js packages (Web UI)

Direct dependencies are `next`, `react`, `react-dom`, `@headlessui/react`,
`@heroicons/react`, `ioredis`, `js-yaml`, `better-sqlite3`, `mysql2` and `ssh2`, all under
the MIT license. The packages installed with them use MIT, ISC, Apache-2.0, BSD-2/3-Clause,
BlueOak-1.0.0, 0BSD, CC0-1.0, CC-BY-4.0 and Unlicense, with these exceptions:

| Package | License | Note |
|---|---|---|
| `@img/sharp-libvips-*` | LGPL-3.0-or-later | Optional dependency of `next` (via `sharp`). Prebuilt shared library that `sharp` loads at run time. |
| `axe-core` | MPL-2.0 | Development only (`eslint-config-next`). Not part of the production build. |

The Web UI build also contains the Geist and Geist Mono fonts, which `next/font` downloads at
build time. They are licensed under OFL-1.1 (<https://github.com/vercel/geist-font>).

To list every installed package and its license:

```bash
cd src/gui/gadgetini-web && npx --yes license-checker --summary
```

### Grafana plugin

| Plugin | License |
|---|---|
| HTML graphics panel (`gapit-htmlgraphics-panel`) | MIT |

## Programs gadgetini runs with

gadgetini does not include or link these programs. They are installed as separate packages and
communicate with gadgetini over the network or through files.

| Program | License |
|---|---|
| Redis server (Debian 12 package) | BSD-3-Clause |
| Prometheus | Apache-2.0 |
| Grafana 11.2.2 | AGPL-3.0 (see [Grafana](#grafana)) |
| nginx | BSD-2-Clause |
| Node.js | MIT |

## Grafana

`src/gui/grafana/common/grafana-config.sh` changes the installed Grafana in place: it replaces
the product name in the frontend bundle and swaps the logo files. It also sets the light theme
in `grafana.ini`. Nothing else in Grafana is changed.

Users reach this modified Grafana over the network, so AGPL-3.0 §13 requires that its source is
offered to them. Each dashboard links to this section (**Source code**, top right). The
corresponding source is:

- Grafana 11.2.2: <https://github.com/grafana/grafana/tree/v11.2.2>
- the changes: [`src/gui/grafana/common/grafana-config.sh`](src/gui/grafana/common/grafana-config.sh)
  and the logo files next to it

The Grafana name and logo are trademarks of Grafana Labs.

## Software preinstalled on gadgetini units

gadgetini units ship with a Debian 12 (bookworm)-based operating system and the software above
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
