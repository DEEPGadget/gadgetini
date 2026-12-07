# Documentation

All documents of this repository, by topic. Diagrams are in [images/](images/).

## Overview

| Document | Contents |
|---|---|
| [README](../README.md) | What gadgetini is, architecture, getting started |
| [CHANGELOG](../CHANGELOG.md) | Release notes |

## Components

| Document | Contents |
|---|---|
| [Data Crawler, Host Crawler, Exporter](../src/exporter/README.md) | Sensor collection, fan curve, `pcb_config.yaml`, host telemetry, Prometheus endpoint, Redis keys, tests with fake data |
| [Display](../src/display/README.md) | TFT screens, model profiles, `config.ini`, screen layout |
| [Web UI](../src/gui/gadgetini-web/README.md) | Settings page, API routes, build |
| [Grafana](../src/gui/grafana/README.md) | Dashboards, thresholds, alert rules, setup, editing the HTML panels |
| [Installation and services](../src/configure/README.md) | Install scripts, systemd units, USB network, Redis access |

## Reference

| Document | Contents |
|---|---|
| [Redis keys](../src/exporter/README.md#redis-keys) | Every key and which component writes it |
| [Thresholds](../src/gui/grafana/README.md#thresholds) | Normal / Warning / Critical bands shared by the dashboards, alerts and fan curve |
| [Third-party notices](../THIRD_PARTY_NOTICES.md) | Licenses of bundled and used components |

## Diagrams

| Image | Used in |
|---|---|
| [architecture.svg](images/architecture.svg) | README |
| [exporter.svg](images/exporter.svg) | src/exporter |
| [display.svg](images/display.svg), [screen-layout.svg](images/screen-layout.svg) | src/display |
| [webui.svg](images/webui.svg) | src/gui/gadgetini-web |
| [grafana.svg](images/grafana.svg) | src/gui/grafana |
| [configure.svg](images/configure.svg) | src/configure |
