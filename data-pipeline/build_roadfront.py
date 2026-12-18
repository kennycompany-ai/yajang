"""가게 앞 도로 도형·소화전 — 서비스 범위만 잘라 src/data/roadfront.json 으로 (T-143)

원본(레포에 넣지 않음):
  - 서울시 도시계획시설(도로) UPIS_C_UQ151 SHP (서울 열린데이터 OA-21134, 2026-09판, EPSG:5174, dbf cp949)
  - 서울시 소방용수시설 CSV (OA-21306, 2025-12-31, cp949, 위도·경도 칸)
범위: 사당 남현동 가게 화면(src/data/namhyeon.json) + 서울 달빛야장 1기 6곳(public/boundary/daldbit.geojson) 주변.
도로 링은 범위 상자와 겹치는 것을 통째로 넣는다(가게 앞 폭을 잴 때 링이 잘리면 폭이 짧게 나오므로).

  python3 data-pipeline/build_roadfront.py <UPIS_C_UQ151 경로(확장자 없이)> <소방용수 csv>
"""
import json
import math
import re
import struct
import sys
from pathlib import Path

from pyproj import Transformer

ROOT = Path(__file__).resolve().parent.parent
SHP, CSV = sys.argv[1], sys.argv[2]
TO_WGS = Transformer.from_crs(5174, 4326, always_xy=True)  # 인허가 X·Y 와 같은 좌표계 — 2097 로 바꾸면 약 250m 어긋남


def dbf(p):
    b = open(p + ".dbf", "rb").read()
    n, hl, rl = struct.unpack("<xxxxIHH", b[:12])
    fs, o = [], 32
    while b[o] != 0x0D:
        fs.append((b[o:o + 11].split(b"\0")[0].decode("ascii", "ignore"), b[o + 16]))
        o += 32
    rows = []
    for i in range(n):
        r = b[hl + i * rl + 1:hl + (i + 1) * rl]
        d, q = {}, 0
        for nm, ln in fs:
            d[nm] = r[q:q + ln].decode("cp949", "ignore").strip()
            q += ln
        rows.append(d)
    return rows


def shp(p):
    b = open(p + ".shp", "rb").read()
    o, out = 100, []
    while o < len(b):
        _, cl = struct.unpack(">II", b[o:o + 8])
        st = struct.unpack("<i", b[o + 8:o + 12])[0]
        if st == 0:
            out.append([])
            o += 8 + cl * 2
            continue
        np_, npt = struct.unpack("<ii", b[o + 44:o + 52])
        parts = struct.unpack(f"<{np_}i", b[o + 52:o + 52 + 4 * np_])
        q = o + 52 + 4 * np_
        pts = [struct.unpack("<dd", b[q + 16 * k:q + 16 * k + 16]) for k in range(npt)]
        out.append([pts[parts[k]:(parts[k + 1] if k + 1 < np_ else npt)] for k in range(np_)])
        o += 8 + cl * 2
    return out


# ── 범위 상자 (경위도) ─────────────────────────────────────────────
def box(pts, m):
    lons = [p[0] for p in pts]
    lats = [p[1] for p in pts]
    dl = m / 111000
    dn = m / (111000 * math.cos(math.radians(37.5)))
    return (min(lons) - dn, min(lats) - dl, max(lons) + dn, max(lats) + dl)


nh = json.load(open(ROOT / "src/data/namhyeon.json"))
areas = [("사당 남현동", box([(s["lon"], s["lat"]) for s in nh["shops"]], 200))]
for f in json.load(open(ROOT / "public/boundary/daldbit.geojson"))["features"]:
    g = f["geometry"]
    lines = g["coordinates"] if g["type"] == "MultiLineString" else [g["coordinates"]] if g["type"] == "LineString" else []
    pts = [tuple(p) for ln in lines for p in ln]
    if pts:
        areas.append((f["properties"].get("name", ""), box(pts, 300)))


# 겹치는 상자는 합친다 — 같은 링이 두 상자로 두 번 잘려 들어가면 짝홀 안/밖 판정이 깨진다
boxes = [a for _, a in areas]
merged = True
while merged:
    merged = False
    for i in range(len(boxes)):
        for j in range(i + 1, len(boxes)):
            a, b = boxes[i], boxes[j]
            if not (a[2] < b[0] or a[0] > b[2] or a[3] < b[1] or a[1] > b[3]):
                boxes[i] = (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))
                del boxes[j]
                merged = True
                break
        if merged:
            break


def clip(ring, a):
    """Sutherland–Hodgman — 링을 상자로 자른다(상자 안쪽의 안/밖 판정·경계는 그대로)"""
    x0, y0, x1, y1 = a
    pts = ring[:-1] if ring[0] == ring[-1] else ring
    for inside, cut in (
        (lambda p: p[0] >= x0, lambda p, q: (x0, p[1] + (q[1] - p[1]) * (x0 - p[0]) / (q[0] - p[0]))),
        (lambda p: p[0] <= x1, lambda p, q: (x1, p[1] + (q[1] - p[1]) * (x1 - p[0]) / (q[0] - p[0]))),
        (lambda p: p[1] >= y0, lambda p, q: (p[0] + (q[0] - p[0]) * (y0 - p[1]) / (q[1] - p[1]), y0)),
        (lambda p: p[1] <= y1, lambda p, q: (p[0] + (q[0] - p[0]) * (y1 - p[1]) / (q[1] - p[1]), y1)),
    ):
        out = []
        for i, q in enumerate(pts):
            p = pts[i - 1]
            if inside(q):
                if not inside(p):
                    out.append(cut(p, q))
                out.append(q)
            elif inside(p):
                out.append(cut(p, q))
        pts = out
        if not pts:
            return []
    return pts + [pts[0]] if len(pts) >= 3 else []


def hit(bb):
    return any(not (bb[2] < a[0] or bb[0] > a[2] or bb[3] < a[1] or bb[1] > a[3]) for _, a in areas)


# ── 도로 도형 ──────────────────────────────────────────────────────
A, G = dbf(SHP), shp(SHP)
feats, seen = [], set()
for a, g in zip(A, G):
    rings = []
    for r in g:
        w = [TO_WGS.transform(x, y) for x, y in r]
        bb = (min(p[0] for p in w), min(p[1] for p in w), max(p[0] for p in w), max(p[1] for p in w))
        if not hit(bb):
            continue
        key = (round(r[0][0], 2), round(r[0][1], 2), len(r))
        if key in seen:  # 같은 링이 두 도형에 겹쳐 실린 경우
            continue
        seen.add(key)
        for ab in boxes:  # 합친 상자마다 잘라 넣는다 (상자끼리 안 겹치므로 같은 땅이 두 번 들어가지 않음)
            c = clip(w, ab)
            if c:
                rings.append([[round(x, 7), round(y, 7)] for x, y in c])
    if rings:
        feats.append({"nm": a.get("DGM_NM", ""), "rings": rings})

# ── 소화전 (깨진 값은 숫자만 남기고 서울 범위로 거름) ────────────────
def num(s):
    s = re.sub(r"[^0-9.]", "", s)
    if s.count(".") > 1:
        return None
    try:
        return float(s)
    except ValueError:
        return None


hyd = []
import csv
for row in csv.reader(open(CSV, encoding="cp949", errors="ignore")):
    if len(row) < 9 or row[0] == "시설번호":
        continue
    la, lo = num(row[7]), num(row[8])
    if la is None or lo is None or not (37 < la < 38 and 126 < lo < 128):
        continue
    if hit((lo, la, lo, la)):
        hyd.append([round(lo, 6), round(la, 6)])

out = {
    "built_at": __import__("datetime").date.today().isoformat(),
    "src": {
        "roads": "서울시 도시계획시설(도로) UPIS_C_UQ151 · 서울 열린데이터광장 OA-21134 · 2026-09",
        "hydrants": "서울시 소방용수시설 · 서울 열린데이터광장 OA-21306 · 2025-12-31",
    },
    "areas": [n for n, _ in areas],
    "roads": feats,
    "hydrants": hyd,
}
p = ROOT / "src/data/roadfront.json"
p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print(p, f"{p.stat().st_size/1024:.0f}KB", "도형", len(feats), "링", sum(len(f["rings"]) for f in feats), "소화전", len(hyd), out["areas"])
