"""Generate docs/images/architecture.svg (the README architecture diagram).

Usage: python3 docs/images/gen_architecture.py docs/images/architecture.svg
Edit the layout here and regenerate; the SVG is the committed output.
"""
import sys

W, H = 1240, 800
F = "Segoe UI, Helvetica Neue, Arial, sans-serif"
MONO = "Consolas, SFMono-Regular, Menlo, monospace"
LINE = "#3B5B8C"

out = []
add = out.append


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=13, weight=400, fill="#1F2937", anchor="middle", family=F):
    add(f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" font-weight="{weight}" '
        f'fill="{fill}" text-anchor="{anchor}">{esc(s)}</text>')


def card(x, y, w, h, label, color, lines, mono_first=True):
    """White card, body text lines on top, coloured label bar at the bottom."""
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="#FFFFFF" filter="url(#shadow)"/>')
    bar = 34
    add(f'<rect x="{x+6}" y="{y+h-bar-6}" width="{w-12}" height="{bar}" rx="7" fill="{color}"/>')
    text(x + w / 2, y + h - 6 - bar / 2 + 6, label, size=15, weight=700, fill="#FFFFFF")
    n = len(lines)
    body_top, body_bot = y + 8, y + h - bar - 6
    for i, s in enumerate(lines):
        cy = body_top + (body_bot - body_top) * (i + 1) / (n + 1) + 5
        if i == 0 and mono_first:
            text(x + w / 2, cy, s, size=14, weight=600, fill="#111827", family=MONO)
        else:
            text(x + w / 2, cy, s, size=12, fill="#4B5563")


def hw(x, y, w, h, title, sub):
    add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="#F8FAFC" stroke="#94A3B8" '
        f'stroke-width="1.5" stroke-dasharray="5 4"/>')
    text(x + w / 2, y + h / 2 - 3, title, size=13, weight=700, fill="#334155")
    text(x + w / 2, y + h / 2 + 15, sub, size=11, fill="#64748B")


def pill(x, y, s, fill=LINE, size=11):
    w = 7 * len(s) * size / 11 + 16
    add(f'<rect x="{x - w/2}" y="{y - 11}" width="{w}" height="20" rx="10" fill="{fill}"/>')
    text(x, y + 3.5, s, size=size, weight=600, fill="#FFFFFF")


def path(d, start=False, end=True, dash=False, width=3):
    m = (' marker-end="url(#arrow)"' if end else "") + (' marker-start="url(#arrowS)"' if start else "")
    da = ' stroke-dasharray="7 5"' if dash else ""
    add(f'<path d="{d}" fill="none" stroke="{LINE}" stroke-width="{width}" stroke-linejoin="round"{da}{m}/>')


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
  <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto">
    <path d="M0,0 L10,5 L0,10 z" fill="#3B5B8C"/>
  </marker>
  <marker id="arrowS" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="5" markerHeight="5" orient="auto">
    <path d="M10,0 L0,5 L10,10 z" fill="#3B5B8C"/>
  </marker>
</defs>''')
add(f'<rect width="{W}" height="{H}" rx="24" fill="#F3F4F6"/>')

# panels
panel(20, 20, 790, 760, "gadgetini · Raspberry Pi 4")
panel(840, 20, 380, 760, "Host server · dg5W / dg5R")

# grid: columns A/B/C, rows 1/2/3
CW, CH = 210, 110
A, B, C = 50, 310, 570
R1, R2, R3 = 80, 255, 430

GREEN = "#5DBB63"
card(A, R1, CW, CH, "Prometheus", "#E6522C", [":9090", "time-series store"])
card(B, R1, CW, CH, "Grafana", "#F2902F", [":3000", "dashboards · alerts"])
card(C, R1, CW, CH, "nginx", "#0B8A3E", [":80", "/ → Web UI · /dashboard → Grafana"])
card(A, R2, CW, CH, "Exporter", GREEN, ["sensor_exporter.py", ":9003 /metrics"])
card(B, R2, CW, CH, "Redis", "#D82C20", [":6379", "in-memory sensor cache"])
card(C, R2, CW, CH, "Web UI", "#1F2937", ["gadgetini-web", "Next.js :3001 · settings"])
card(A, R3, CW, CH, "Display", GREEN, ["display_main.py", "rotating viewers · leak alert"])
card(B, R3, CW, CH, "Data Crawler", GREEN, ["data_crawler.py", "auto-detect backend · fan curve"])

# attached hardware strip
HY, HH, HW = 640, 78, 150
add(f'<line x1="40" y1="{HY-38}" x2="790" y2="{HY-38}" stroke="#D1D5DB" stroke-dasharray="4 4"/>')
text(48, HY - 46, "attached hardware", size=12, weight=600, fill="#6B7280", anchor="start")
hw(80, HY, HW, HH, "TFT LCD", "ST7789 1.9\" 320×170")
hw(280, HY, HW, HH, "PCB control board", "pumps · fans · NTC · leak")
hw(455, HY, HW, HH, "ADS1256 ADC", "legacy Gen1–2")
hw(630, HY, HW, HH, "Env sensors", "HDC302x/AHT20/DHT11")

cx = lambda col: col + CW / 2  # noqa: E731

# Redis -> Exporter -> Prometheus -> Grafana
path(f"M{B},{R2+CH/2} L{A+CW+4},{R2+CH/2}")
path(f"M{cx(A)},{R2} L{cx(A)},{R1+CH+4}")
pill(cx(A), R2 - 32, "HTTP pull")
path(f"M{A+CW},{R1+CH/2} L{B-4},{R1+CH/2}")
# nginx -> Grafana (/dashboard), nginx -> Web UI (/)
path(f"M{C},{R1+CH/2} L{B+CW+4},{R1+CH/2}")
path(f"M{cx(C)},{R1+CH} L{cx(C)},{R2-4}")
# Web UI <-> Redis
path(f"M{C-4},{R2+CH/2} L{B+CW+4},{R2+CH/2}", start=True)
# Crawler -> Redis
path(f"M{cx(B)},{R3} L{cx(B)},{R2+CH+4}")
# Redis -> Display (elbow)
path(f"M{B+30},{R2+CH} L{B+30},{R2+CH+32} L{cx(A)},{R2+CH+32} L{cx(A)},{R3-4}")
# Display -> TFT
path(f"M{cx(A)},{R3+CH} L{cx(A)},{HY-4}")
pill(cx(A) + 30, R3 + CH + 30, "SPI")
# Crawler <-> hardware bus
bus_y = R3 + CH + 45
path(f"M{cx(B)},{bus_y} L{cx(B)},{R3+CH+4}")
add(f'<path d="M355,{bus_y} L705,{bus_y}" stroke="{LINE}" stroke-width="3" fill="none"/>')
add(f'<circle cx="{cx(B)}" cy="{bus_y}" r="4.5" fill="{LINE}"/>')
for x, lbl in ((355, "RS485 · Modbus"), (530, "SPI"), (705, "I²C / GPIO")):
    path(f"M{x},{bus_y} L{x},{HY-4}", start=(x == 355))
    pill(x, (bus_y + HY) / 2, lbl, fill="#64748B", size=10)

# host side
HX, HWID = 870, 320
add(f'<rect x="{HX}" y="{R2-25}" width="{HWID}" height="250" rx="12" fill="#FFFFFF" filter="url(#shadow)"/>')
text(HX + HWID / 2, R2 + 8, "data_crawler_host.py", size=14, weight=600, fill="#111827", family=MONO)
text(HX + HWID / 2, R2 + 28, "every 1 s, as data_crawler.service", size=12, fill="#4B5563")
chips = [("CPU · power", "#2F6E9E"), ("Memory", "#2F6E9E"), ("NVIDIA GPU", "#E58E1A"),
         ("FuriosaAI NPU", "#E58E1A"), ("NIC · InfiniBand", "#7C3AED"), ("NVMe", "#0F766E"),
         ("PCIe switch", "#0F766E")]
cxs, cy0 = [HX + 20, HX + 165], R2 + 48
for i, (s, col) in enumerate(chips):
    x, y = cxs[i % 2], cy0 + (i // 2) * 30
    add(f'<rect x="{x}" y="{y}" width="135" height="24" rx="6" fill="{col}"/>')
    text(x + 67.5, y + 16.5, s, size=11.5, weight=600, fill="#FFFFFF")
add(f'<rect x="{HX+6}" y="{R2+225-40}" width="{HWID-12}" height="34" rx="7" fill="{GREEN}"/>')
text(HX + HWID / 2, R2 + 225 - 17, "Host Crawler", size=15, weight=700, fill="#FFFFFF")

# server box
SY = 560
add(f'<rect x="{HX+40}" y="{SY}" width="{HWID-80}" height="150" rx="12" fill="#1F2937" filter="url(#shadow)"/>')
for i in range(4):
    add(f'<rect x="{HX+60}" y="{SY+18+i*22}" width="{HWID-120}" height="14" rx="3" fill="#374151"/>')
    for j in range(6):
        add(f'<circle cx="{HX+HWID-80-j*12}" cy="{SY+25+i*22}" r="2.5" fill="{"#34D399" if j == 0 else "#6B7280"}"/>')
add(f'<rect x="{HX+40}" y="{SY+150-34}" width="{HWID-80}" height="34" rx="0" fill="#38BDF8"/>')
add(f'<rect x="{HX+40}" y="{SY+150-34}" width="{HWID-80}" height="34" rx="12" fill="#38BDF8"/>')
text(HX + HWID / 2, SY + 150 - 11, "dg5W / dg5R", size=16, weight=700, fill="#0F172A")
path(f"M{HX+HWID/2},{SY} L{HX+HWID/2},{R2+225+4}")
pill(HX + HWID / 2, (SY + R2 + 225) / 2, "smi · sensors · ipmi")

# host -> Redis over USB network
uy = R2 + CH + 30
path(f"M{HX},{uy} L{B+CW-40},{uy} L{B+CW-40},{R2+CH+4}")
pill(700, uy, "USB network · IPv6", size=11)

add("</svg>")
open(sys.argv[1], "w", encoding="utf-8", newline="\n").write("\n".join(out) + "\n")
