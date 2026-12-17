"""지도용 남현동 필지 레이어 — public/data/namhyeon-parcels.geojson
입력: cache/parcels.json(토지소유공간정보, WGS84) + cache/landuse_zones.json(토지이용계획)
필지마다 용도지역 대분류(z)·지목·소유 구분만 남긴다. 소유자 개인정보·연령대 없음."""
import json, pathlib
H = pathlib.Path(__file__).parent
P = json.load(open(H / "cache/parcels.json"))
Z = json.load(open(H / "cache/landuse_zones.json"))["zones"]

def zcat(names):
    main = [n for n in names if "(저촉)" not in n] or [n.replace("(저촉)", "") for n in names]
    s = " ".join(main)
    kinds = set()
    for n in main:
        if "전용주거" in n: kinds.add("jeon")
        elif "일반주거" in n: kinds.add("il")
        elif "준주거" in n: kinds.add("jun")
        elif "상업" in n: kinds.add("sang")
        elif "녹지" in n: kinds.add("nok")
    if len(kinds) > 1: return "mix", s
    return (kinds.pop() if kinds else "etc"), s

def own(o, sh):
    if o == "군유지": return "구 소유"
    if o == "시, 도유지": return "시 소유"
    if o == "국유지": return "국가 소유"
    if o == "": return f"공동 소유({sh}명)" if sh and sh >= 2 else "구분 없음"
    return o

def rnd(c):
    return [rnd(x) for x in c] if isinstance(c[0], list) else [round(c[0], 6), round(c[1], 6)]

out = []
for f in P["features"]:
    p = f["properties"]
    if p["dong"] != "남현동": continue
    zc, zn = zcat(Z.get(p["pnu"], []))
    g = f["geometry"]
    out.append({"type": "Feature", "geometry": {"type": g["type"], "coordinates": rnd(g["coordinates"])},
                "properties": {"j": p["jibun"], "jm": p["jimok"], "o": own(p["own"], p.get("shares")), "z": zc, "zn": zn, "a": p["area"]}})
dst = H.parent / "public/data/namhyeon-parcels.geojson"
dst.parent.mkdir(parents=True, exist_ok=True)
json.dump({"type": "FeatureCollection", "base": {"own": P["base_date"], "zone": json.load(open(H / "cache/landuse_zones.json"))["base_date"]}, "features": out},
          open(dst, "w"), ensure_ascii=False, separators=(",", ":"))
from collections import Counter
print(len(out), dst.stat().st_size, Counter(x["properties"]["z"] for x in out))
