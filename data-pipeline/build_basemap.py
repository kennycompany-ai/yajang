#!/usr/bin/env python3
"""서울 전체 바탕 지도용 GeoJSONSeq 3층 생성 → tippecanoe 로 PMTiles.
  python3 build_basemap.py <토지이용계획 CSV> <토지소유 SHP base> <건물통합 SHP base> <도로구간 SHP base> <출력폴더>
출처(모두 공공): 국토교통부 토지이용계획정보·토지소유공간정보·GIS건물통합정보(브이월드), 행정안전부 도로명주소 도로구간.
공개 레포 원칙: 소유자 연령대·변동일·건물 고유번호 등은 넣지 않는다(소유 구분·지목·지번·용도·층수·도로명만)."""
import csv, json, os, re, sys
import numpy as np, shapefile
from pyproj import Transformer
from shapely.geometry import shape, mapping
from shapely import transform as stf

lu_csv, own_shp, bld_shp, road_shp, out = sys.argv[1:6]
os.makedirs(out, exist_ok=True)

def cat(nm):
    if "전용주거" in nm: return "jeon"
    if "일반주거" in nm: return "il"
    if "준주거" in nm: return "jun"
    if "상업" in nm: return "sang"
    if "공업" in nm: return "gong"
    if "녹지" in nm: return "nok"
    return None

# 1) 필지별 용도지역 대분류 (포함 우선, 없으면 저촉) — 서울 전체
inc, touch = {}, {}
with open(lu_csv if os.environ.get("ONLY") in (None, "", "parcels") else os.devnull, encoding="cp949", errors="replace") as f:
    r = csv.reader(f); next(r, None)
    for row in r:
        nm, rel = row[10], row[8]
        if not nm.endswith("지역"): continue
        c = cat(nm)
        if not c: continue
        (inc if rel == "포함" else touch).setdefault(row[0], set()).add(c)
def zone(pnu):
    s = inc.get(pnu) or touch.get(pnu) or set()
    return "mix" if len(s) > 1 else (next(iter(s)) if s else "etc")
print("zones", len(inc), len(touch), flush=True)

def tf(src):
    t = Transformer.from_crs(src, 4326, always_xy=True)
    return lambda g: stf(g, lambda c: np.round(np.array(t.transform(c[:, 0], c[:, 1])).T, 6))

def own(o, sh):
    return {"군유지": "구 소유", "시, 도유지": "시 소유", "국유지": "국가 소유"}.get(o) or (o if o else ("공동 소유" if sh >= 2 else "구분 없음"))

def dump(name, it):
    n = 0
    with open(os.path.join(out, name), "w", encoding="utf-8") as w:
        for g, p in it:
            if g.is_empty: continue
            w.write(json.dumps({"type": "Feature", "geometry": mapping(g), "properties": p}, ensure_ascii=False, separators=(",", ":")) + "\n"); n += 1
    print(name, n, flush=True)

# 2) 필지 (EPSG:5186)
T = tf(5186)
def parcels():
    for sr in shapefile.Reader(own_shp, encoding="cp949").iterShapeRecords():
        r = sr.record
        yield T(shape(sr.shape.__geo_interface__)), {"p": r[0], "j": r[5], "jm": r[20], "o": own(r[8] or "", int(r[9] or 0)), "z": zone(r[0])}
if os.environ.get("ONLY") in (None, "", "parcels"): dump("parcels.geojsonl", parcels())

# 3) 건물 (EPSG:5186) — 주용도·지상층수
def bldgs():
    for sr in shapefile.Reader(bld_shp, encoding="cp949").iterShapeRecords():
        r = sr.record
        g = shape(sr.shape.__geo_interface__)
        nm = (r[24] or "").strip()
        if re.fullmatch(r"[A-Za-z]?\d+(동|호|층)?|[가-힣]?동|제?\d+[동호]?|\(.*\)", nm): nm = ""
        pr = {"u": r[9] or "", "f": int(r[26] or 0), "sa": round(g.area)}
        if nm: pr["nm"] = nm
        yield T(g), pr
if os.environ.get("ONLY") in (None, "", "bldg"): dump("bldg.geojsonl", bldgs())

# 4) 도로구간 (EPSG:5179) — 도로명·등급(1고속 2대로 3로 4길)·폭
T2 = tf(5179)
def roads():
    rd = shapefile.Reader(road_shp, encoding="cp949")
    names = [f[0] for f in rd.fields[1:]]
    for sr in rd.iterShapeRecords():
        r = dict(zip(names, sr.record))
        yield T2(shape(sr.shape.__geo_interface__)), {"n": r["RN"], "c": int(r["ROA_CLS_SE"] or 4), "w": float(r["ROAD_BT"] or 0)}
if os.environ.get("ONLY") in (None, "", "roads"): dump("roads.geojsonl", roads())
