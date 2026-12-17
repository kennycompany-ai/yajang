#!/usr/bin/env python3
"""남현동 일반음식점 지번 → 국토교통부 건축HUB 건축물대장정보 서비스 getBrJijiguInfo(지역지구구역) → cache/zoning.json
키 값은 출력·저장하지 않는다."""
import json, os, re, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
KST = timezone(timedelta(hours=9)); HERE = os.path.dirname(os.path.abspath(__file__))
SIGUNGU, BJDONG = "11620", "10300"  # 관악구, 남현동 (법정동코드 1162010300)
key = next(l.split("=", 1)[1].strip().strip('"\'') for l in open(os.path.expanduser("~/.config/kenny/opendata.env"), encoding="utf-8") if l.startswith("OPENDATA_API_KEY="))
lic = json.load(open(os.path.join(HERE, "cache", "licensed_3200000.json"), encoding="utf-8"))
def jibun(addr):
    m = re.search(r"남현동\s+(산\s*)?(\d+)(?:-(\d+))?", addr or "")
    if not m: return None
    return ("1" if m.group(1) else "0", m.group(2).zfill(4), (m.group(3) or "0").zfill(4))
def q(j):
    plat, bun, ji = j
    p = urllib.parse.urlencode({"serviceKey": key, "sigunguCd": SIGUNGU, "bjdongCd": BJDONG, "platGbCd": plat,
                                "bun": bun, "ji": ji, "_type": "json", "numOfRows": 50})
    for i in range(5):
        try:
            with urllib.request.urlopen("https://apis.data.go.kr/1613000/BldRgstHubService/getBrJijiguInfo?" + p, timeout=60) as r:
                d = json.loads(r.read().decode("utf-8"))
            it = d["response"]["body"]["items"]
            it = it.get("item", []) if isinstance(it, dict) else []
            return [{"gb": x.get("jijiguGbCd"), "gbNm": x.get("jijiguGbCdNm"), "nm": x.get("jijiguCdNm"), "etc": x.get("etcJijigu"), "plat": x.get("platPlc")} for x in (it if isinstance(it, list) else [it])]
        except Exception:
            time.sleep(2 + i * 2)
    return None
keys = sorted({j for x in lic["raw"] if "남현동" in (x.get("LOTNO_ADDR") or "") and (j := jibun(x["LOTNO_ADDR"]))})
with ThreadPoolExecutor(8) as ex:
    res = dict(zip(keys, ex.map(q, keys)))
out = {"fetched_at": datetime.now(KST).strftime("%Y-%m-%d %H:%M"), "source": "https://www.data.go.kr/data/15134735/openapi.do",
       "by_jibun": {"-".join(k): v for k, v in res.items()}}
json.dump(out, open(os.path.join(HERE, "cache", "zoning.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(len(keys), sum(1 for v in res.values() if v), sum(1 for v in res.values() if v is None))
