#!/usr/bin/env python3
"""서울 전체 일반·휴게음식점 판정 → 지도 타일용 shops.geojsonl + 검색 색인 + 구별 집계
  python3 build_seoul_shops.py <토지이용계획 CSV> <토지소유 SHP base> <타일 원본 출력폴더>
가게 좌표(EPSG:5174) → 필지(토지소유) → 용도지역(토지이용계획) → 구별 옥외영업 조례 유형 → 판정.
가게 앞 땅 = 건물 필지 소유 + 1m 안 맞닿은 도로 필지 2개. 연락처·소유자 연령대는 넣지 않는다."""
import csv, json, os, re, sys
from collections import Counter, defaultdict
import numpy as np, shapefile
from pyproj import Transformer
from shapely.geometry import shape, Point
from shapely.strtree import STRtree

lu_csv, own_shp, out = sys.argv[1:4]
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..")
src = json.load(open(os.path.join(HERE, "cache", "seoul_shops_all.json"), encoding="utf-8"))

# 구별 옥외영업 조례 유형 (자료조사/01-제도현황.md, 법제처 확인 2026-12-17 · 성동 입법예고 2026-12-17)
ORD = {
    "11620": {"type": "auto", "name": "관악구", "label": "주거지역 자동 금지 (일반주거 23~07시, 전용주거 22~06시)"},
    "11140": {"type": "auto", "name": "중구", "label": "일반주거지역 자동 금지 (23~07시)"},
    "11350": {"type": "disc", "name": "노원구", "label": "주거지역, 민원 다수 시 구청장이 제한 가능 (22~04시)"},
    "11230": {"type": "disc", "name": "동대문구", "label": "전 지역, 민원 다수 시 구청장이 제한 가능 (23~07시)"},
    "11200": {"type": "plan", "name": "성동구", "label": "조례 제정 예고 중 (2026-12-17 입법예고, 의견 ~2027-01-06) — 민원 다수 시 제한 가능(23~07시) 안"},
}

def cat(nm):
    for k, v in (("전용주거", "jeon"), ("일반주거", "il"), ("준주거", "jun"), ("상업", "sang"), ("공업", "gong"), ("녹지", "nok")):
        if k in nm: return v
inc, touch = defaultdict(set), defaultdict(set)
with open(lu_csv, encoding="cp949", errors="replace") as f:
    r = csv.reader(f); next(r)
    for row in r:
        nm, rel = row[10], row[8]
        if nm.endswith("지역") and cat(nm):
            (inc if rel == "포함" else touch)[row[0]].add(nm)
print("zones", len(inc), flush=True)

P, G = [], []
for sr in shapefile.Reader(own_shp, encoding="cp949").iterShapeRecords():
    r = sr.record
    P.append((r[0], r[5], r[8] or "", int(r[9] or 0), r[20], round(float(r[22] or 0), 1))); G.append(shape(sr.shape.__geo_interface__))
T = STRtree(G); print("parcels", len(P), flush=True)

def own_label(o, sh):
    if not o: return f"공동 소유({sh}명)" if sh >= 2 else "소유 구분 없음"
    return {"군유지": "구 소유", "시, 도유지": "시 소유", "국유지": "국가 소유"}.get(o, o)

def status(gu, zs):
    o = ORD.get(gu)
    if not o: return "none"
    if o["type"] == "plan": return "plan"
    if gu == "11230": return "disc"   # 동대문: 전 지역 대상 — 용도지역과 무관
    if not zs: return "unknown"
    c = {cat(z) for z in zs}
    resid = bool(c & {"il", "jeon", "jun"})
    if gu == "11350": return "disc" if resid else "free"
    if "jeon" in c and gu == "11620": return "limit22"
    if "il" in c: return "limit23"
    if "jeon" in c: return "unknown"
    return "free"

TO = Transformer.from_crs(5174, 5186, always_xy=True); TW = Transformer.from_crs(5174, 4326, always_xy=True)
lot_cache = {}
def lot_info(o):
    if o in lot_cache: return lot_cache[o]
    lot = G[o]
    nb = [i for i in T.query(lot.buffer(1.0)) if i != o and P[i][4] == "도로" and G[i].distance(lot) < 1.0]
    lot_cache[o] = nb; return nb

feats, index = [], []
cnt = defaultdict(Counter); miss = Counter()
for r in src["rows"]:
    try: x, y = float(r["X"]), float(r["Y"])
    except ValueError: miss["좌표 없음"] += 1; continue
    X, Y = TO.transform(x, y); lon, lat = TW.transform(x, y)
    if not (126.7 < lon < 127.3 and 37.4 < lat < 37.75): miss["좌표 이상"] += 1; continue
    pt = Point(X, Y); note = []
    inside = [i for i in T.query(pt) if G[i].contains(pt)]
    if inside: o = int(inside[0])
    else:
        o = int(T.nearest(pt)); d = G[o].distance(pt)
        if d > 30: miss["필지 30m 밖"] += 1; continue
        note.append(f"가게 좌표가 필지 경계 밖({d:.0f}m)")
    pnu, jibun, ow, sh, jm, ar = P[o]
    gu = pnu[:5]
    zs = sorted(inc.get(pnu) or touch.get(pnu) or [])
    st = status(gu, zs)
    roads = sorted(lot_info(o), key=lambda i: G[i].distance(pt))[:2]
    if not roads: note.append("맞닿은 도로 필지 없음")
    m = re.search(r"서울특별시\s+\S+구\s+(\S+?(동|가|로)\d*가?)\s", r["SITEWHLADDR"] + " ")
    dong = m.group(1) if m else ""
    addr = (r["RDNWHLADDR"] or r["SITEWHLADDR"]).replace("서울특별시 ", "")
    addr = re.sub(r"\s*\(.*\)$", "", addr)
    props = {"id": r["MGTNO"], "n": r["BPLCNM"], "k": r["kind"], "b": r["UPTAENM"], "st": st, "gu": gu,
             "z": " · ".join(zs[:2]), "p": pnu, "j": f"{dong} {jibun}".strip(), "jm": jm, "o": own_label(ow, sh), "ar": ar,
             "rd": ";".join(f"{P[i][0]}|{P[i][1]}|{own_label(P[i][2], P[i][3])}" for i in roads),
             "nt": " · ".join(note), "fa": r["FACILTOTSCP"], "a": addr}
    feats.append(json.dumps({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]}, "properties": props},
                            ensure_ascii=False, separators=(",", ":")))
    index.append([r["MGTNO"], r["BPLCNM"], addr, round(lon, 6), round(lat, 6), st, r["kind"][0]])
    cnt[gu][st] += 1; cnt[gu]["k:" + r["kind"]] += 1

os.makedirs(out, exist_ok=True)
open(os.path.join(out, "shops.geojsonl"), "w", encoding="utf-8").write("\n".join(feats) + "\n")
os.makedirs(os.path.join(ROOT, "basemap"), exist_ok=True)
json.dump(index, open(os.path.join(ROOT, "basemap", "shops-index.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
total = Counter()
for c in cnt.values(): total.update(c)
json.dump({"fetched_at": src["fetched_at"], "services": src["services"], "mapped": len(feats), "missing": dict(miss),
           "total": dict(total), "by_gu": {g: dict(c) for g, c in sorted(cnt.items())}, "ordinances": ORD},
          open(os.path.join(ROOT, "public", "boundary", "seoul-shops-stats.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("mapped", len(feats), dict(miss), dict(total))
