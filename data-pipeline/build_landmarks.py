#!/usr/bin/env python3
"""길 찾기용 표지 — 지하철역(서울 열린데이터 subwayStationMaster) · 공원·산(토지소유 필지 지목 공원·임야)
  python3 build_landmarks.py <토지소유 SHP base> → public/boundary/stations.geojson, seoul-green.geojson"""
import json, os, sys, urllib.request
from collections import defaultdict
import numpy as np, shapefile
from pyproj import Transformer
from shapely.geometry import shape, mapping, MultiPolygon
from shapely.ops import unary_union
from shapely import transform as stf
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "boundary")
def key():
    for line in open(os.path.expanduser("~/.config/kenny/opendata.env"), encoding="utf-8"):
        if line.startswith("SEOUL_OPENAPI_KEY="): return line.split("=", 1)[1].strip().strip('"\'')
rows = json.load(urllib.request.urlopen(f"http://openapi.seoul.go.kr:8088/{key()}/json/subwayStationMaster/1/1000/", timeout=60))["subwayStationMaster"]["row"]
st = defaultdict(lambda: {"lines": set(), "pts": []})
for r in rows:
    nm = r["BLDN_NM"].split("(")[0].strip()
    st[nm]["lines"].add(r["ROUTE"]); st[nm]["pts"].append((float(r["LOT"]), float(r["LAT"])))
feats = []
for nm, v in st.items():
    lon = sum(p[0] for p in v["pts"]) / len(v["pts"]); lat = sum(p[1] for p in v["pts"]) / len(v["pts"])
    if not (126.7 < lon < 127.3 and 37.4 < lat < 37.75): continue
    feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]},
                  "properties": {"name": nm + "역" if not nm.endswith("역") else nm, "lines": " · ".join(sorted(v["lines"])), "n": len(v["lines"])}})
json.dump({"type": "FeatureCollection", "source": "서울 열린데이터광장 서울시 역사마스터 정보(subwayStationMaster)", "features": feats},
          open(f"{OUT}/stations.geojson", "w"), ensure_ascii=False, separators=(",", ":"))
print("stations", len(feats), flush=True)
tr = Transformer.from_crs(5186, 4326, always_xy=True)
T = lambda g: stf(g, lambda c: np.round(np.array(tr.transform(c[:, 0], c[:, 1])).T, 6))
gs = [shape(sr.shape.__geo_interface__).buffer(0) for sr in shapefile.Reader(sys.argv[1], encoding="cp949").iterShapeRecords(fields=["A20"])
      if sr.record[0] in ("공원", "임야")]
g = unary_union(gs).buffer(4).buffer(-4).simplify(6)
g = MultiPolygon([p for p in (g.geoms if isinstance(g, MultiPolygon) else [g]) if p.area > 20000])
json.dump({"type": "FeatureCollection", "features": [{"type": "Feature", "geometry": mapping(T(g)), "properties": {}}]},
          open(f"{OUT}/seoul-green.geojson", "w"), separators=(",", ":"))
print("green", len(gs), os.path.getsize(f"{OUT}/seoul-green.geojson"))
