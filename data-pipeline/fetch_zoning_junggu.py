#!/usr/bin/env python3
"""중구 예시 가게 후보(을지로3가·신당동) 지번 → 건축물대장 지역지구구역(용도지역) → cache/zoning_junggu.json
키 값은 출력·저장하지 않는다."""
import json, os, re, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
KST = timezone(timedelta(hours=9)); HERE = os.path.dirname(os.path.abspath(__file__))
SIGUNGU = "11140"
DONGS = {"을지로3가": "15500", "신당동": "16200"}  # 국토교통부 법정동코드 1114015500·1114016200
key = next(l.split("=", 1)[1].strip().strip('"\'') for l in open(os.path.expanduser("~/.config/kenny/opendata.env"), encoding="utf-8") if l.startswith("OPENDATA_API_KEY="))
lic = json.load(open(os.path.join(HERE, "cache", "licensed_3010000.json"), encoding="utf-8"))
def jibun(addr):
    for dong, code in DONGS.items():
        m = re.search(dong + r"\s+(산\s*)?(\d+)(?:-(\d+))?", addr or "")
        if m: return (code, "1" if m.group(1) else "0", m.group(2).zfill(4), (m.group(3) or "0").zfill(4))
def q(j):
    bj, plat, bun, ji = j
    p = urllib.parse.urlencode({"serviceKey": key, "sigunguCd": SIGUNGU, "bjdongCd": bj, "platGbCd": plat, "bun": bun, "ji": ji, "_type": "json", "numOfRows": 50})
    for i in range(4):
        try:
            with urllib.request.urlopen("https://apis.data.go.kr/1613000/BldRgstHubService/getBrJijiguInfo?" + p, timeout=60) as r:
                d = json.loads(r.read().decode("utf-8"))
            it = d["response"]["body"]["items"]
            it = it.get("item", []) if isinstance(it, dict) else []
            return [{"gb": x.get("jijiguGbCd"), "nm": x.get("jijiguCdNm")} for x in (it if isinstance(it, list) else [it])]
        except Exception:
            time.sleep(2 + i * 2)
    return None
rows = [x for x in lic["raw"] if x.get("DTL_SALS_STTS_NM") == "영업" and jibun(x.get("LOTNO_ADDR"))]
eul = [x for x in rows if "을지로3가" in x["LOTNO_ADDR"]][:25]
sin = [x for x in rows if "신당동" in x["LOTNO_ADDR"]][:60]
keys = sorted({jibun(x["LOTNO_ADDR"]) for x in eul + sin})
with ThreadPoolExecutor(8) as ex:
    res = dict(zip(keys, ex.map(q, keys)))
out = {"fetched_at": datetime.now(KST).strftime("%Y-%m-%d %H:%M"), "source": "https://www.data.go.kr/data/15134735/openapi.do",
       "by_jibun": {"-".join(k): v for k, v in res.items()}}
json.dump(out, open(os.path.join(HERE, "cache", "zoning_junggu.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
for x in eul + sin:
    z = res.get(jibun(x["LOTNO_ADDR"]))
    zl = sorted({i["nm"] for i in (z or []) if i["gb"] == "1"})
    print(x["MNG_NO"], x["BPLC_NM"], "|", x["LOTNO_ADDR"], "|", zl if z is not None else "FAIL")
