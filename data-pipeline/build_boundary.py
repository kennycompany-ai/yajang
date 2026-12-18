#!/usr/bin/env python3
"""서울 25개 구·서울 바깥 가림막 경계 — 토지소유 필지(SHP)를 구별로 합쳐 만든다(별도 행정경계 파일 불필요).
  python3 build_boundary.py <토지소유 SHP base> <건물통합 SHP base(구 이름 확인용)> → public/boundary/seoul-gu.geojson, seoul-mask.geojson"""
import json, os, sys
from collections import defaultdict
import numpy as np, shapefile
from pyproj import Transformer
from shapely.geometry import shape, mapping, box, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely import transform as stf

own_shp, bld_shp = sys.argv[1:3]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "boundary")
os.makedirs(OUT, exist_ok=True)

names = {}
for rec in shapefile.Reader(bld_shp, encoding="cp949").iterRecords(fields=["A4", "A23"]):
    if rec[1] not in names and rec[0]:
        names[rec[1]] = rec[0].split()[1]
    if len(names) >= 25: break

groups = defaultdict(list)
for sr in shapefile.Reader(own_shp, encoding="cp949").iterShapeRecords(fields=["A0"]):
    groups[sr.record[0][:5]].append(shape(sr.shape.__geo_interface__).buffer(0))
tr = Transformer.from_crs(5186, 4326, always_xy=True)
T = lambda g: stf(g, lambda c: np.round(np.array(tr.transform(c[:, 0], c[:, 1])).T, 6))

def clean(g):
    # 필지 사이 틈을 메우고 작은 구멍 제거, 10m 단순화
    g = g.buffer(3).buffer(-3).simplify(8)
    polys = [p for p in (g.geoms if isinstance(g, MultiPolygon) else [g]) if p.area > 20000]
    return MultiPolygon([Polygon(p.exterior) for p in polys]) if len(polys) > 1 else Polygon(polys[0].exterior)

gus = {}
for code, gs in sorted(groups.items()):
    gus[code] = clean(unary_union(gs)); print(code, names.get(code), len(gs), flush=True)
seoul = clean(unary_union(list(gus.values())))
feats = []
for code, g in gus.items():
    c = g.representative_point()
    feats.append({"type": "Feature", "geometry": mapping(T(g)), "properties": {"code": code, "name": names.get(code, code)}})
labels = [{"type": "Feature", "geometry": mapping(T(g.representative_point())), "properties": {"code": c, "name": names.get(c, c)}} for c, g in gus.items()]
json.dump({"type": "FeatureCollection", "features": feats}, open(f"{OUT}/seoul-gu.geojson", "w"), ensure_ascii=False, separators=(",", ":"))
json.dump({"type": "FeatureCollection", "features": labels}, open(f"{OUT}/seoul-gu-label.geojson", "w"), ensure_ascii=False, separators=(",", ":"))
world = box(-1e6, -1e6, 1.5e6, 2e6)  # EPSG:5186 기준 넉넉한 사각형
mask = world.difference(seoul)
json.dump({"type": "FeatureCollection", "features": [
    {"type": "Feature", "geometry": mapping(T(mask)), "properties": {}},
]}, open(f"{OUT}/seoul-mask.geojson", "w"), separators=(",", ":"))
json.dump({"type": "FeatureCollection", "features": [{"type": "Feature", "geometry": mapping(T(seoul)), "properties": {}}]},
          open(f"{OUT}/seoul.geojson", "w"), separators=(",", ":"))
print("done", {f: os.path.getsize(f"{OUT}/{f}") for f in os.listdir(OUT)})

# 물(한강·하천) — 지목 하천·구거·유지 필지를 합친 것. 낮은 확대에서 서울 모양을 알아보게 한다.
water = []
for sr in shapefile.Reader(own_shp, encoding="cp949").iterShapeRecords(fields=["A20"]):
    if sr.record[0] in ("하천", "유지"):
        water.append(shape(sr.shape.__geo_interface__).buffer(0))
w = unary_union(water).buffer(4).buffer(-4).simplify(6)
w = MultiPolygon([p for p in (w.geoms if isinstance(w, MultiPolygon) else [w]) if p.area > 30000])
json.dump({"type": "FeatureCollection", "features": [{"type": "Feature", "geometry": mapping(T(w)), "properties": {}}]},
          open(f"{OUT}/seoul-water.geojson", "w"), separators=(",", ":"))
print("water", len(water), os.path.getsize(f"{OUT}/seoul-water.geojson"))
