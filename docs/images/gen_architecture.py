"""Generate docs/images/architecture.svg (the README architecture diagram).

Usage: python3 docs/images/gen_architecture.py docs/images/architecture.svg
Edit the layout here and regenerate; the SVG is the committed output.
"""
import sys

W, H = 1240, 960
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
    text(x + w / 2, y + 67, line2, size=12, fill="#4B5563")


def hw(x, y, w, h, title, sub):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#F8FAFC" stroke="#94A3B8" '
        f'stroke-width="1.5" stroke-dasharray="5 4"/>')
    text(x + w / 2, y + h / 2 - 4, title, size=13.5, weight=700, fill="#334155")
    text(x + w / 2, y + h / 2 + 15, sub, size=11.5, fill="#64748B")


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

panel(20, 20, 790, 920, "gadgetini · Raspberry Pi 4")
panel(840, 20, 380, 920, "Host server · dg5W / dg5R")

# grid
CW, CH = 200, 120
A, B, C = 40, 300, 575
R1, R2, R3 = 222, 412, 602
cx = {A: A + CW / 2, B: B + CW / 2, C: C + CW / 2}
WEB_X, WEB_W = B, C + CW - B

# ── browser: the two URLs an operator opens ──────────────────────────
BX, BY, BW, BH = A, 78, C + CW - A, 104
add(f'<rect x="{BX}" y="{BY}" width="{BW}" height="{BH}" rx="10" fill="#FFFFFF" stroke="#CBD5E1" '
    f'filter="url(#shadow)"/>')
add(f'<path d="M{BX},{BY + 26} V{BY + 10} Q{BX},{BY} {BX + 10},{BY} H{BX + BW - 10} Q{BX + BW},{BY} '
    f'{BX + BW},{BY + 10} V{BY + 26} Z" fill="#E5E7EB"/>')
for i, col in enumerate(("#F87171", "#FBBF24", "#34D399")):
    add(f'<circle cx="{BX + 16 + i * 15}" cy="{BY + 13}" r="4.5" fill="{col}"/>')
text(BX + 70, BY + 17.5, "web browser", size=12, weight=600, fill="#6B7280", anchor="start")


def url_row(y, label, color, url):
    add(f'<rect x="{BX + 14}" y="{y}" width="{BW - 28}" height="28" rx="14" fill="#F1F5F9" stroke="#E2E8F0"/>')
    add(f'<rect x="{BX + 18}" y="{y + 4}" width="92" height="20" rx="10" fill="{color}"/>')
    text(BX + 64, y + 18, label, size=11.5, weight=700, fill="#FFFFFF")
    text(BX + 124, y + 19, url, size=13.5, weight=600, fill="#111827", anchor="start", family=MONO)


url_row(BY + 34, "Settings", "#1F2937", "http://[gadgetini IP]")
url_row(BY + 68, "Dashboard", "#F2902F", "http://[gadgetini IP]/dashboard")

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

# ── connectors (Pi) ───────────────────────────────────────────────────
g1, g2 = R1 + CH + (R2 - R1 - CH) / 2, R2 + CH + (R3 - R2 - CH) / 2  # row-gap centre lines

# browser -> Web UI (Settings URL), browser -> Grafana (Dashboard URL, via nginx /dashboard)
path(f"M{WEB_X + WEB_W / 2},{BY + BH} L{WEB_X + WEB_W / 2},{R1 - 4}")
path(f"M{cx[A]},{BY + BH} L{cx[A]},{R1 - 4}")
pill(cx[A], (BY + BH + R1) / 2, "/dashboard", fill="#F2902F", size=10.5)
pill(WEB_X + WEB_W / 2, (BY + BH + R1) / 2, "/", fill="#1F2937", size=10.5)
# Web UI <-> Redis
path(f"M{cx[B]},{R1 + CH + 4} L{cx[B]},{R2 - 4}", start=True)
pill(cx[B] + 82, g1, "control · status")
# Prometheus -> Grafana
path(f"M{cx[A]},{R2} L{cx[A]},{R1 + CH + 4}")
# Exporter -> Prometheus (scrape)
path(f"M{A + 50},{R3} L{A + 50},{R2 + CH + 4}")
pill(A + 50, g2 - 2, "scrape", size=10.5)
# Redis -> Exporter
path(f"M{B + 20},{R2 + CH} L{B + 20},{g2} L{A + 150},{g2} L{A + 150},{R3 - 4}")
# Data Crawler -> Redis
path(f"M{cx[B]},{R3} L{cx[B]},{R2 + CH + 4}")
# Redis -> Display
path(f"M{B + 180},{R2 + CH} L{B + 180},{g2} L{cx[C]},{g2} L{cx[C]},{R3 - 4}")

# ── attached hardware: what is sensed / driven ────────────────────────
HY, HH = 807, 82
add(f'<line x1="40" y1="{HY - 22}" x2="790" y2="{HY - 22}" stroke="#D1D5DB" stroke-dasharray="4 4"/>')
text(530, HY - 30, "attached hardware", size=12, weight=600, fill="#6B7280", anchor="start")
hw(40, HY, 165, HH, "Pumps & fans", "PWM drive · fan RPM")
hw(222, HY, 175, HH, "Coolant loop", "temp in/out · leak · level")
hw(414, HY, 160, HH, "Chassis", "air temp · humidity · vibration")
hw(C + 10, HY, CW - 20, HH, "Front display", "status screen")

bus_y = R3 + CH + 38
path(f"M{cx[B]},{bus_y} L{cx[B]},{R3 + CH + 4}")
add(f'<path d="M122,{bus_y} L494,{bus_y}" stroke="{LINE}" stroke-width="3" fill="none"/>')
add(f'<circle cx="{cx[B]}" cy="{bus_y}" r="4.5" fill="{LINE}"/>')
path(f"M122,{bus_y} L122,{HY - 4}", start=True)      # pumps & fans: drive + tach
path(f"M309,{HY} L309,{bus_y + 4}")                   # coolant: sensed
path(f"M494,{HY} L494,{bus_y + 4}")                   # chassis: sensed
path(f"M{cx[C]},{R3 + CH} L{cx[C]},{HY - 4}")         # display -> screen

# ── host side ─────────────────────────────────────────────────────────
HX, HWID, HTOP, HHGT = 870, 320, 390, 265
add(f'<rect x="{HX}" y="{HTOP}" width="{HWID}" height="{HHGT}" rx="12" fill="#FFFFFF" filter="url(#shadow)"/>')
service_badge(HX + HWID / 2, HTOP + 20, "data_crawler.service")
text(HX + HWID / 2, HTOP + 49, "data_crawler_host.py", size=14, weight=700, fill="#111827", family=MONO)
text(HX + HWID / 2, HTOP + 67, "host telemetry, every second", size=12, fill="#4B5563")
chips = [("CPU · power", "#2F6E9E"), ("Memory", "#2F6E9E"), ("GPU", "#E58E1A"),
         ("NPU", "#E58E1A"), ("NIC link · temp", "#7C3AED"), ("NVMe temp", "#0F766E"),
         ("PCIe switch temp", "#0F766E")]
for i, (s, col) in enumerate(chips):
    x, y = (HX + 20, HX + 165)[i % 2], HTOP + 84 + (i // 2) * 30
    add(f'<rect x="{x}" y="{y}" width="135" height="24" rx="6" fill="{col}"/>')
    text(x + 67.5, y + 16.5, s, size=11.5, weight=600, fill="#FFFFFF")
add(f'<rect x="{HX + 6}" y="{HTOP + HHGT - 40}" width="{HWID - 12}" height="34" rx="7" fill="{GREEN}"/>')
text(HX + HWID / 2, HTOP + HHGT - 17, "Host Crawler", size=15, weight=700, fill="#FFFFFF")

# server
SY = 745
add(f'<rect x="{HX + 40}" y="{SY}" width="{HWID - 80}" height="150" rx="12" fill="#1F2937" filter="url(#shadow)"/>')
for i in range(4):
    add(f'<rect x="{HX + 60}" y="{SY + 18 + i * 22}" width="{HWID - 120}" height="14" rx="3" fill="#374151"/>')
    for j in range(6):
        add(f'<circle cx="{HX + HWID - 80 - j * 12}" cy="{SY + 25 + i * 22}" r="2.5" '
            f'fill="{"#34D399" if j == 0 else "#6B7280"}"/>')
add(f'<path d="M{HX + 40},{SY + 116} H{HX + HWID - 40} V{SY + 138} Q{HX + HWID - 40},{SY + 150} '
    f'{HX + HWID - 52},{SY + 150} H{HX + 52} Q{HX + 40},{SY + 150} {HX + 40},{SY + 138} Z" fill="#38BDF8"/>')
text(HX + HWID / 2, SY + 139, "dg5W / dg5R", size=16, weight=700, fill="#0F172A")
path(f"M{HX + HWID / 2},{SY} L{HX + HWID / 2},{HTOP + HHGT + 4}")

# host -> Redis over the USB link (enters Redis from the right)
uy = R2 + 60
path(f"M{HX},{uy} L{B + CW + 4},{uy}")
pill((B + CW + C + CW) / 2 + 20, uy, "USB network · IPv6")

# ── legend ────────────────────────────────────────────────────────────
service_badge(150, 922, "name.service")
text(222, 926, "= systemd service", size=12, fill="#4B5563", anchor="start")
add(f'<rect x="372" y="914" width="26" height="16" rx="4" fill="#F8FAFC" stroke="#94A3B8" stroke-dasharray="4 3"/>')
text(406, 926, "= hardware attached to the Pi", size=12, fill="#4B5563", anchor="start")

add("</svg>")
open(sys.argv[1], "w", encoding="utf-8", newline="\n").write("\n".join(out) + "\n")
