#!/usr/bin/env python3
"""v2 판정 데이터 → src/data/namhyeon.json
가게 = 서울 열린데이터 일반음식점 인허가(LOCALDATA_072404) · 용도지역 = 토지이용계획(필지) 우선, 건축물대장 교차 확인
가게 앞 땅 = 토지소유공간정보(필지·지목·소유 구분). 조례·시행규칙·실시간·생활인구 블록은 기존 파일에서 이어받는다."""
import json, os, re
from collections import Counter
from datetime import datetime, timezone, timedelta
from pyproj import Transformer
from shapely.geometry import shape, Point, mapping
from shapely.strtree import STRtree
from shapely import transform as stf
import numpy as np
KST = timezone(timedelta(hours=9)); HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "src", "data", "namhyeon.json")
prev = json.load(open(OUT, encoding="utf-8"))
lic = json.load(open(os.path.join(HERE, "cache", "seoul_licensed.json"), encoding="utf-8"))
lu = json.load(open(os.path.join(HERE, "cache", "landuse_zones.json"), encoding="utf-8"))
pc = json.load(open(os.path.join(HERE, "cache", "parcels.json"), encoding="utf-8"))
bz = json.load(open(os.path.join(HERE, "cache", "zoning.json"), encoding="utf-8"))
TF = Transformer.from_crs("EPSG:5174", "EPSG:4326", always_xy=True)
TM = Transformer.from_crs(4326, 5186, always_xy=True)
def tm(g): return stf(g, lambda c: np.array(TM.transform(c[:, 0], c[:, 1])).T)
P = [f for f in pc["features"] if f["properties"]["dong"] == "남현동"]
G = [tm(shape(f["geometry"])) for f in P]; T = STRtree(G)

def pnu(addr):
    m = re.search(r"남현동\s+(산\s*)?(\d+)(?:-(\d+))?", addr or "")
    return None if not m else "1162010300" + ("2" if m.group(1) else "1") + m.group(2).zfill(4) + (m.group(3) or "0").zfill(4)
def bkey(addr):
    m = re.search(r"남현동\s+(산\s*)?(\d+)(?:-(\d+))?", addr or "")
    return None if not m else "-".join(("1" if m.group(1) else "0", m.group(2).zfill(4), (m.group(3) or "0").zfill(4)))
def own_label(p):
    o = p["own"]
    if not o: return f"공동 소유({p['shares']}명)" if p["shares"] >= 2 else "소유 구분 없음"
    return {"군유지": "구 소유", "시, 도유지": "시 소유", "국유지": "국가 소유"}.get(o, o)
def status(zones):
    z = [x.split("(")[0] for x in zones]
    if any("전용주거" in x for x in z): return "limit22"
    if any("일반주거" in x for x in z): return "limit23"
    return "free" if z else "unknown"
def land(lon, lat):
    x, y = TM.transform(lon, lat); p = Point(x, y)
    inside = [i for i in T.query(p) if G[i].contains(p)]
    note = None
    if inside: o = inside[0]
    else:
        o = int(T.nearest(p)); note = f"가게 좌표가 필지 경계 밖({G[o].distance(p):.1f}m) — 확인 필요"
    pr = P[o]["properties"]; lot = G[o]
    nb = [i for i in T.query(lot.buffer(1.0)) if i != o and G[i].distance(lot) < 1.0]
    roads = sorted([i for i in nb if P[i]["properties"]["jimok"] == "도로"], key=lambda i: G[i].distance(p))
    if not roads: note = (note + " · " if note else "") + "맞닿은 도로 필지 없음 — 확인 필요"
    def geo(i): return json.loads(json.dumps(mapping(shape(P[i]["geometry"]))), parse_float=lambda v: round(float(v), 6))
    return {"pnu": pr["pnu"], "jibun": pr["jibun"], "jimok": pr["jimok"], "own": own_label(pr), "area": pr["area"],
            "roads": [{"jibun": P[i]["properties"]["jibun"], "own": own_label(P[i]["properties"])} for i in roads[:2]],
            "note": note, "geo": [geo(o)] + [geo(i) for i in roads[:2]]}

shops = []; cross = Counter()
for r in lic["raw"]:
    if "남현동" not in r["SITEWHLADDR"]: continue
    try: lon, lat = TF.transform(float(r["X"]), float(r["Y"]))
    except ValueError: continue
    p = pnu(r["SITEWHLADDR"]); zl = lu["zones"].get(p or "", [])
    bitems = bz["by_jibun"].get(bkey(r["SITEWHLADDR"]) or "")
    zb = sorted({i["nm"].strip() for i in (bitems or []) if i.get("gb") == "1" and i.get("nm")})
    st = status(zl)
    if zb: cross["일치" if status(zb) == st else "불일치"] += 1
    else: cross["건축물대장 없음"] += 1
    shops.append({"id": r["MGTNO"], "name": r["BPLCNM"], "biz": r.get("UPTAENM") or "",
                  "addr": r.get("RDNWHLADDR") or r["SITEWHLADDR"], "jibun": r["SITEWHLADDR"],
                  "lon": round(lon, 6), "lat": round(lat, 6), "scl": r.get("FACILTOTSCP"), "site_area": r.get("SITEAREA"),
                  "surr": "", "bldg": "", "zones": zl, "zones_bldg": zb, "st": st, "src": "landuse" if zl else "none",
                  "lic_ymd": r.get("APVPERMYMD"), "land": land(lon, lat)})
shops.sort(key=lambda s: s["name"])
cnt = Counter(s["st"] for s in shops)
now = datetime.now(KST).strftime("%Y-%m-%d %H:%M")
keep_src = [s for s in prev["sources"] if "실시간 도시데이터" in s["name"] or "생활인구" in s["name"] or "law.go.kr" in s["org"]]
sources = [
  {"name": "서울시 일반음식점 인허가 정보 (LOCALDATA_072404)", "org": "서울특별시 (서울 열린데이터광장 OpenAPI)", "url": lic["source"],
   "at": lic["fetched_at"], "n": f"서울 전체 {lic['api_total']:,}건 수신 → 남현동 영업 중 {len(shops)}곳"},
  {"name": "토지이용계획정보 (용도지역)", "org": "국토교통부 (브이월드 공간정보 다운로드)", "url": "https://www.vworld.kr/dtmk/dtmk_ntads_s002.do?svcCde=NA&dsId=14",
   "at": f"기준일 {lu['base_date']}", "n": "필지별 용도지역 — 판정 기준"},
  {"name": "토지소유공간정보 (필지 경계·지목·소유 구분)", "org": "국토교통부 (브이월드 공간정보 다운로드, CC BY)", "url": "https://www.vworld.kr/dtmk/dtmk_ntads_s002.do?svcCde=NA&dsId=12",
   "at": f"기준일 {pc['base_date']}", "n": "가게 앞 땅 — 건물 필지·맞닿은 도로"},
  {"name": "건축물대장 지역지구구역 (getBrJijiguInfo)", "org": "국토교통부 (공공데이터포털 data.go.kr)", "url": bz.get("source", ""),
   "at": bz.get("fetched_at", ""), "n": f"교차 확인 — 판정 일치 {cross['일치']} · 불일치 {cross['불일치']} · 대장 항목 없음 {cross['건축물대장 없음']}"}] + keep_src
snap = dict(prev); snap.update({"built_at": now, "counts": dict(cnt), "total": len(shops), "shops": shops, "sources": sources,
            "crosscheck": dict(cross)})
json.dump(snap, open(OUT, "w", encoding="utf-8"), ensure_ascii=False)
print(len(shops), dict(cnt), dict(cross), os.path.getsize(OUT))
