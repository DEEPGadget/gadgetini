"""Generate docs/images/architecture.svg (the README architecture diagram).

Usage: python3 docs/images/gen_architecture.py docs/images/architecture.svg
Edit the layout here and regenerate; the SVG is the committed output.
"""
import sys

W, H = 1205, 950
F = "Segoe UI, Helvetica Neue, Arial, sans-serif"
MONO = "Consolas, SFMono-Regular, Menlo, monospace"
LINE = "#3B5B8C"
GREEN = "#5DBB63"
SVC_BG, SVC_FG = "#E0EAFF", "#1E3A8A"

out = []
add = out.append


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=13, weight=400, fill="#1F2937", anchor="middle", family=F):
    add(f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" font-weight="{weight}" '
        f'fill="{fill}" text-anchor="{anchor}">{esc(s)}</text>')


def service_badge(cx, cy, name):
    """systemd unit badge: gear dot + unit name."""
    w = 6.4 * len(name) + 30
    add(f'<rect x="{cx - w/2}" y="{cy - 10}" width="{w}" height="20" rx="10" fill="{SVC_BG}" '
        f'stroke="#BFD0FF"/>')
    add(f'<circle cx="{cx - w/2 + 12}" cy="{cy}" r="4.5" fill="none" stroke="{SVC_FG}" stroke-width="2.2" '
        f'stroke-dasharray="2.2 1.3"/>')
    text(cx + 8, cy + 4, name, size=11, weight=600, fill=SVC_FG, family=MONO)


def card(x, y, w, h, label, color, service, line1, line2, line1_size=14):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="#FFFFFF" filter="url(#shadow)"/>')
    bar = 34
    add(f'<rect x="{x+6}" y="{y+h-bar-6}" width="{w-12}" height="{bar}" rx="7" fill="{color}"/>')
    text(x + w / 2, y + h - 6 - bar / 2 + 6, label, size=15, weight=700, fill="#FFFFFF")
    if service:
        service_badge(x + w / 2, y + 20, service)
    text(x + w / 2, y + 49, line1, size=line1_size, weight=700, fill="#111827", family=MONO)
    text(x + w / 2, y + 68, line2, size=12.5, weight=500, fill="#1F2937")


def hw(x, y, w, h, title, lines):
    """Hardware card: solid border, title, then what it senses or drives."""
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#FFFFFF" stroke="#334155" '
        f'stroke-width="1.6"/>')
    text(x + w / 2, y + 24, title, size=15, weight=700, fill="#111827")
    add(f'<line x1="{x + 12}" y1="{y + 34}" x2="{x + w - 12}" y2="{y + 34}" stroke="#CBD5E1"/>')
    for i, s in enumerate(lines):
        text(x + 14, y + 56 + i * 21, "• " + s, size=13, weight=500, fill="#111827", anchor="start")


def pill(x, y, s, fill=LINE, size=11):
    w = 6.6 * len(s) * size / 11 + 18
    add(f'<rect x="{x - w/2}" y="{y - 10}" width="{w}" height="20" rx="10" fill="{fill}"/>')
    text(x, y + 4, s, size=size, weight=600, fill="#FFFFFF")


def path(d, start=False, end=True, width=3):
    m = (' marker-end="url(#arrow)"' if end else "") + (' marker-start="url(#arrowS)"' if start else "")
    add(f'<path d="{d}" fill="none" stroke="{LINE}" stroke-width="{width}" stroke-linejoin="round"{m}/>')


def panel(x, y, w, h, tag):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="22" fill="#FFFFFF" fill-opacity="0.72" '
        f'stroke="#E5E7EB"/>')
    tw = 8.2 * len(tag) + 28
    add(f'<rect x="{x+18}" y="{y+16}" width="{tw}" height="32" rx="8" fill="#4B5563"/>')
    text(x + 18 + tw / 2, y + 37, tag, size=15, weight=700, fill="#FFFFFF")


# ── canvas ────────────────────────────────────────────────────────────
add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
add('''<defs>
  <filter id="shadow" x="-10%" y="-10%" width="120%" height="130%">
    <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#0F172A" flood-opacity="0.12"/>
  </filter>
  <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="3.3" markerHeight="3.3" orient="auto">
    <path d="M0,0 L10,5 L0,10 z" fill="#3B5B8C"/>
  </marker>
  <marker id="arrowS" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="3.3" markerHeight="3.3" orient="auto">
    <path d="M10,0 L0,5 L10,10 z" fill="#3B5B8C"/>
  </marker>
</defs>''')
add(f'<rect width="{W}" height="{H}" rx="24" fill="#F3F4F6"/>')

panel(20, 20, 790, 880, "gadgetini")
HPX, HPW, HPY = 840, 345, 310
panel(HPX, HPY, HPW, 900 - HPY, "Host server")

# grid
CW, CH = 200, 120
A, B, C = 40, 300, 575
R1, R2, R3 = 200, 366, 532
cx = {A: A + CW / 2, B: B + CW / 2, C: C + CW / 2}
WEB_X, WEB_W = B, C + CW - B

# ── browser: the two URLs an operator opens ──────────────────────────
BX, BY, BW, BH = A, 78, C + CW - A, 104
add(f'<rect x="{BX}" y="{BY}" width="{BW}" height="{BH}" rx="10" fill="#FFFFFF" stroke="#CBD5E1" '
    f'filter="url(#shadow)"/>')
add(f'<path d="M{BX},{BY + 26} V{BY + 10} Q{BX},{BY} {BX + 10},{BY} H{BX + BW - 10} Q{BX + BW},{BY} '
    f'{BX + BW},{BY + 10} V{BY + 26} Z" fill="#E5E7EB"/>')
text(BX + 16, BY + 17.5, "Web browser", size=12.5, weight=700, fill="#111827", anchor="start")


def url_row(y, label, color, url, target):
    add(f'<rect x="{BX + 14}" y="{y}" width="{BW - 28}" height="28" rx="14" fill="#F1F5F9" stroke="#E2E8F0"/>')
    add(f'<rect x="{BX + 18}" y="{y + 4}" width="92" height="20" rx="10" fill="{color}"/>')
    text(BX + 64, y + 18, label, size=11.5, weight=700, fill="#FFFFFF")
    text(BX + 124, y + 19, url, size=13.5, weight=600, fill="#111827", anchor="start", family=MONO)
    text(BX + BW - 28, y + 19, "opens " + target, size=12.5, weight=700, fill="#111827", anchor="end")


url_row(BY + 34, "Settings", "#1F2937", "http://[gadgetini IP]", "Web UI")
url_row(BY + 68, "Dashboard", "#F2902F", "http://[gadgetini IP]/dashboard", "Grafana")

# ── row 1: Grafana, Web UI ────────────────────────────────────────────
card(A, R1, CW, CH, "Grafana", "#F2902F", "grafana-server.service", ":3000", "dashboards · alert rules")
card(WEB_X, R1, WEB_W, CH, "Web UI", "#1F2937", "gadgetini_ui.service  ·  nginx.service",
     "nginx :80 → Next.js :3001", "settings · fan & pump control · display · email alerts")

# ── row 2: Prometheus, Redis ──────────────────────────────────────────
card(A, R2, CW, CH, "Prometheus", "#E6522C", "prometheus.service", ":9090", "metrics store")
card(B, R2, CW, CH, "Redis", "#D82C20", "redis-server.service", ":6379", "sensor cache")

# ── row 3: Exporter, Data Crawler, Display ────────────────────────────
card(A, R3, CW, CH, "Exporter", GREEN, "sensor_exporter.service", "sensor_exporter.py", ":9003 /metrics")
card(B, R3, CW, CH, "Data Crawler", GREEN, "data_crawler.service", "data_crawler.py", "sensing · fan curve")
card(C, R3, CW, CH, "Display", GREEN, "display_pannel.service", "display_main.py", "status screens · leak alert")

# ── connectors (gadgetini) ───────────────────────────────────────────────────
g1, g2 = R1 + CH + (R2 - R1 - CH) / 2, R2 + CH + (R3 - R2 - CH) / 2  # row-gap centre lines

# Web UI <-> Redis
path(f"M{cx[B]},{R1 + CH + 4} L{cx[B]},{R2 - 4}", start=True)
pill(cx[B] + 82, g1, "control · status")
# Prometheus -> Grafana
path(f"M{cx[A]},{R2} L{cx[A]},{R1 + CH + 4}")
# Exporter -> Prometheus (scrape)
path(f"M{cx[A]},{R3} L{cx[A]},{R2 + CH + 4}")
pill(cx[A], (R3 + R2 + CH) / 2 + 5, "scrape", size=10.5)
# Redis -> Exporter
path(f"M{B},{R2 + CH - 20} H{(A + CW + B) / 2} V{R3 + CH / 2} H{A + CW + 4}")
# Data Crawler -> Redis
path(f"M{cx[B]},{R3} L{cx[B]},{R2 + CH + 4}")
# Redis -> Display
path(f"M{B + 180},{R2 + CH} L{B + 180},{g2} L{cx[C]},{g2} L{cx[C]},{R3 - 4}")

# ── hardware layer (one per panel, kept separate) ─────────────────────
LAYER_Y, LAYER_H = R3 + CH + 46, 166


def hw_layer(x, w):
    add(f'<rect x="{x}" y="{LAYER_Y}" width="{w}" height="{LAYER_H}" rx="14" fill="#E8EDF3"/>')
    text(x + 12, LAYER_Y + 18, "HW", size=12, weight=800, fill="#334155", anchor="start")


hw_layer(32, 766)
hw_layer(HPX + 12, HPW - 24)
HY, HH, HWD = LAYER_Y + 24, 134, 178
HX0 = [40, 230, 420, 610]
hw(HX0[0], HY, HWD, HH, "Pumps & fans", ["Pump speed (PWM)", "Fan speed (PWM)", "Fan RPM (tachometer)"])
hw(HX0[1], HY, HWD, HH, "Coolant sensors", ["Inlet temp. (cold side)", "Outlet temp. (hot side)", "Leak detection",
                                             "Coolant level"])
hw(HX0[2], HY, HWD, HH, "Chassis sensors", ["Air temperature", "Air humidity", "Vibration (dg5W)"])
hw(HX0[3], HY, HWD, HH, "Front display", ["Status screens", "Leak warning"])

# Data Crawler <-> hardware: exits spread symmetrically about the crawler centre,
# each lands on the centre of its hardware card
CB = R3 + CH                       # crawler bottom edge
hc = [x + HWD / 2 for x in HX0]
ex = [cx[B] - 40, cx[B], cx[B] + 40]
yl = [CB + 22, CB + 40, CB + 22]
# pumps & fans: two-way (PWM duty out, RPM back)
path(f"M{ex[0]},{CB + 4} V{yl[0]} H{hc[0]} V{HY - 4}", start=True)
pill((ex[0] + hc[0]) / 2 - 10, yl[0], "PWM duty · RPM", size=10.5)
# coolant and chassis sensors: values are read
path(f"M{hc[1]},{HY} V{yl[1]} H{ex[1]} V{CB + 4}")
path(f"M{hc[2]},{HY} V{yl[2]} H{ex[2]} V{CB + 4}")
# display service -> front display
path(f"M{cx[C]},{R3 + CH} V{HY - 4}")

# ── host side ─────────────────────────────────────────────────────────
HX, HWID, HTOP, HHGT = HPX + 20, 305, HPY + 62, 262
add(f'<rect x="{HX}" y="{HTOP}" width="{HWID}" height="{HHGT}" rx="12" fill="#FFFFFF" filter="url(#shadow)"/>')
service_badge(HX + HWID / 2, HTOP + 20, "data_crawler.service")
text(HX + HWID / 2, HTOP + 49, "data_crawler_host.py", size=14, weight=700, fill="#111827", family=MONO)
text(HX + HWID / 2, HTOP + 68, "host telemetry, every second", size=12.5, weight=500, fill="#1F2937")
chips = [("CPU · power", "#2F6E9E"), ("Memory", "#2F6E9E"), ("GPU", "#E58E1A"),
         ("NPU", "#E58E1A"), ("NIC link · temp", "#7C3AED"), ("NVMe temp", "#0F766E"),
         ("PCIe switch temp", "#0F766E")]
CHW, CHH = 132, 26
for i, (s, col) in enumerate(chips):
    lone = i == len(chips) - 1 and len(chips) % 2
    x = HX + HWID / 2 - CHW / 2 if lone else (HX + HWID / 2 - CHW - 6, HX + HWID / 2 + 6)[i % 2]
    y = HTOP + 84 + (i // 2) * 33
    add(f'<rect x="{x}" y="{y}" width="{CHW}" height="{CHH}" rx="6" fill="{col}"/>')
    text(x + CHW / 2, y + 17.5, s, size=12, weight=600, fill="#FFFFFF")
add(f'<rect x="{HX + 6}" y="{HTOP + HHGT - 40}" width="{HWID - 12}" height="34" rx="7" fill="{GREEN}"/>')
text(HX + HWID / 2, HTOP + HHGT - 17, "Host Crawler", size=15, weight=700, fill="#FFFFFF")

# server (hardware layer), sized to its content
SW, SHT = 240, 112
SX, SY = HX + HWID / 2 - SW / 2, HY + (HH - SHT) / 2
add(f'<rect x="{SX}" y="{SY}" width="{SW}" height="{SHT}" rx="10" fill="#1F2937"/>')
for i in range(3):
    add(f'<rect x="{SX + 16}" y="{SY + 16 + i * 28}" width="{SW - 32}" height="22" rx="4" fill="#374151"/>')
    for j in range(5):
        add(f'<circle cx="{SX + SW - 32 - j * 14}" cy="{SY + 27 + i * 28}" r="3.2" '
            f'fill="{"#34D399" if j == 0 else "#9CA3AF"}"/>')
path(f"M{HX + HWID / 2},{SY} L{HX + HWID / 2},{HTOP + HHGT + 4}")
pill(HX + HWID / 2, (LAYER_Y + HTOP + HHGT) / 2, "nvidia/furiosa-smi · sensors · ipmi", size=10.5)

# host -> Redis over the USB link (enters Redis from the right)
uy = R2 + 60
path(f"M{HX},{uy} L{B + CW + 4},{uy}")
pill((B + CW + C + CW) / 2 + 20, uy, "USB network")

# ── legend ────────────────────────────────────────────────────────────
service_badge(150, 922, "name.service")
text(222, 926.5, "= runs as a systemd service", size=13, weight=600, fill="#111827", anchor="start")
add("</svg>")
open(sys.argv[1], "w", encoding="utf-8", newline="\n").write("\n".join(out) + "\n")
