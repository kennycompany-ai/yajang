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
# 운영 노선명(경부선·분당선…) → 이용자가 아는 노선명 · 공식 노선색
LINE = {"경부선": "1호선", "경인선": "1호선", "경원선": "1호선", "장항선": "1호선", "1호선": "1호선",
        "분당선": "수인분당선", "수인선": "수인분당선", "중앙선": "경의중앙선", "경의중앙선": "경의중앙선",
        "안산선": "4호선", "과천선": "4호선", "진접선": "4호선", "일산선": "3호선", "9호선(연장)": "9호선",
        "7호선(인천)": "7호선", "별내선": "8호선", "신분당선(연장)": "신분당선", "신분당선(연장2)": "신분당선",
        "공항철도1호선": "공항철도", "에버라인선": "용인경전철", "의정부선": "의정부경전철", "수도권 광역급행철도": "GTX-A",
        "우이신설선": "우이신설선", "김포골드라인": "김포골드라인", "인천1호선": "인천1호선", "인천2호선": "인천2호선"}
COLOR = {"1호선": "#0052A4", "2호선": "#00A84D", "3호선": "#EF7C1C", "4호선": "#00A5DE", "5호선": "#996CAC",
         "6호선": "#CD7C2F", "7호선": "#747F00", "8호선": "#E6186C", "9호선": "#BDB092", "경의중앙선": "#77C4A3",
         "공항철도": "#0090D2", "경춘선": "#0C8E72", "수인분당선": "#FABE00", "신분당선": "#D4003B", "우이신설선": "#B7C452",
         "신림선": "#6789CA", "서해선": "#8FC31F", "김포골드라인": "#A17800", "경강선": "#0054A6", "의정부경전철": "#FDA600",
         "용인경전철": "#509F22", "인천1호선": "#7CA8D5", "인천2호선": "#ED8B00", "GTX-A": "#9A6292"}
SHORT = {f"{i}호선": str(i) for i in range(1, 10)} | {"경의중앙선": "경의중앙", "수인분당선": "수인분당", "신분당선": "신분당",
         "공항철도": "공항", "우이신설선": "우이신설", "김포골드라인": "김포골드", "GTX-A": "GTX-A"}
SVC = {f"0{i}호선": f"{i}호선" for i in range(1, 10)} | {"경의선": "경의중앙선", "인천선": "인천1호선", "우이신설경전철": "우이신설선", "김포도시철도": "김포골드라인"}
svc = json.load(urllib.request.urlopen(f"http://openapi.seoul.go.kr:8088/{key()}/json/SearchSTNBySubwayLineInfo/1/1000/", timeout=60))["SearchSTNBySubwayLineInfo"]["row"]
def norm(n): return n.split("(")[0].strip().removesuffix("역")
svc_lines = defaultdict(set)
for r in svc: svc_lines[norm(r["STATION_NM"])].add(SVC.get(r["LINE_NUM"], r["LINE_NUM"]))
def order(l): return (0, int(l[0])) if l[0].isdigit() and l.endswith("호선") and len(l) == 3 else (1, l)
st = defaultdict(lambda: {"lines": set(), "pts": []})
for r in rows:
    nm = norm(r["BLDN_NM"])
    st[nm]["lines"].add(LINE.get(r["ROUTE"], r["ROUTE"])); st[nm]["pts"].append((float(r["LOT"]), float(r["LAT"])))
feats = []
for nm, v in st.items():
    lon = sum(p[0] for p in v["pts"]) / len(v["pts"]); lat = sum(p[1] for p in v["pts"]) / len(v["pts"])
    if not (126.7 < lon < 127.3 and 37.4 < lat < 37.75): continue
    lines = sorted(svc_lines.get(norm(nm)) or v["lines"], key=order)
    pr = {"name": nm if nm.endswith("역") else nm + "역", "lines": "|".join(lines), "n": len(lines), "c1": COLOR.get(lines[0], "#555")}
    for i in range(5):
        l = lines[i] if i < len(lines) else ""
        pr[f"b{i+1}"] = (" " + SHORT.get(l, l)) if l else ""
        pr[f"c{i+1}"] = COLOR.get(l, "#555")
    feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [round(lon, 6), round(lat, 6)]}, "properties": pr})
json.dump({"type": "FeatureCollection", "source": "서울 열린데이터광장 서울시 역사마스터 정보(subwayStationMaster)", "features": feats},
          open(f"{OUT}/stations.geojson", "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(COLOR, open(f"{OUT}/line-colors.json", "w"), ensure_ascii=False)
print("stations", len(feats), flush=True)
if os.environ.get("STATIONS_ONLY"): sys.exit(0)
tr = Transformer.from_crs(5186, 4326, always_xy=True)
T = lambda g: stf(g, lambda c: np.round(np.array(tr.transform(c[:, 0], c[:, 1])).T, 6))
gs = [shape(sr.shape.__geo_interface__).buffer(0) for sr in shapefile.Reader(sys.argv[1], encoding="cp949").iterShapeRecords(fields=["A20"])
      if sr.record[0] in ("공원", "임야")]
g = unary_union(gs).buffer(4).buffer(-4).simplify(6)
g = MultiPolygon([p for p in (g.geoms if isinstance(g, MultiPolygon) else [g]) if p.area > 20000])
json.dump({"type": "FeatureCollection", "features": [{"type": "Feature", "geometry": mapping(T(g)), "properties": {}}]},
          open(f"{OUT}/seoul-green.geojson", "w"), separators=(",", ":"))
print("green", len(gs), os.path.getsize(f"{OUT}/seoul-green.geojson"))
