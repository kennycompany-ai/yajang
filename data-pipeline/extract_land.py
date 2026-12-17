#!/usr/bin/env python3
"""브이월드 원본 파일(로컬) → 시연 지역만 잘라 cache 에 저장.
  python3 extract_land.py <토지이용계획 CSV(AL_D155)> <토지소유공간정보 SHP(.shp 확장자 제외 경로, AL_D160)>
출처: 국토교통부 토지이용계획정보(기준 2026-12-09) · 토지소유공간정보(기준 2026-10-27), 브이월드, CC BY.
공개 레포: 소유자 연령대·변동일 등은 저장하지 않는다 (소유 구분·공유인수·지목·면적·경계만)."""
import csv, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
DONG_CODES = {"1162010300": "남현동", "1120011400": "성수동1가", "1120011500": "성수동2가",
              "1114015500": "을지로3가", "1114016200": "신당동"}
ZONE_KEYS = ("주거", "상업", "공업", "녹지")
lu_csv, own_shp = sys.argv[1], sys.argv[2]
zones = {}
with open(lu_csv, encoding="cp949", errors="replace") as f:
    r = csv.reader(f); next(r)
    for row in r:
        if row[1][:10] not in DONG_CODES: continue
        nm, rel = row[10], row[8]
        if nm.endswith("지역") and any(k in nm for k in ZONE_KEYS) and rel in ("포함", "저촉", "접합"):
            zones.setdefault(row[0], set()).add(nm if rel == "포함" else f"{nm}({rel})")
json.dump({"source": "국토교통부 토지이용계획정보 (브이월드 공간정보 다운로드, CSV)", "base_date": "2026-12-09",
           "zones": {k: sorted(v) for k, v in zones.items()}},
          open(os.path.join(HERE, "cache", "landuse_zones.json"), "w", encoding="utf-8"), ensure_ascii=False)
import shapefile
from pyproj import Transformer
from shapely.geometry import shape, mapping
from shapely import transform as stf
import numpy as np
tr = Transformer.from_crs(5186, 4326, always_xy=True)
rd = shapefile.Reader(own_shp, encoding="cp949")
feats = []
for sr in rd.iterShapeRecords():
    rec = sr.record
    if rec[1] not in DONG_CODES: continue
    g = stf(shape(sr.shape.__geo_interface__), lambda c: np.array(tr.transform(c[:, 0], c[:, 1])).T).simplify(0.0000005)
    feats.append({"type": "Feature", "geometry": mapping(g), "properties": {
        "pnu": rec[0], "dong": DONG_CODES[rec[1]], "jibun": rec[5], "own": rec[8] or "", "shares": int(rec[9] or 0),
        "jimok": rec[20], "area": round(float(rec[22] or 0), 1)}})
json.dump({"type": "FeatureCollection", "source": "국토교통부 토지소유공간정보 (브이월드 공간정보 다운로드, SHP)", "base_date": "2026-10-27",
           "features": feats}, open(os.path.join(HERE, "cache", "parcels.json"), "w", encoding="utf-8"), ensure_ascii=False)
print("zones", len(zones), "parcels", len(feats))
