#!/usr/bin/env python3
"""관악구(3200000) 일반음식점 인허가 — 공공데이터포털 행정안전부_식품_일반음식점 조회서비스 → cache/licensed_raw.json
키 값은 출력·저장하지 않는다."""
import json, math, os, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
KST = timezone(timedelta(hours=9)); HERE = os.path.dirname(os.path.abspath(__file__))
GU = sys.argv[1] if len(sys.argv) > 1 else "3200000"
def load_key():
    for line in open(os.path.expanduser("~/.config/kenny/opendata.env"), encoding="utf-8"):
        if line.startswith("OPENDATA_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
def get_json(url, tries=6):
    last = None
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                d = json.loads(r.read().decode("utf-8"))
            if "OpenAPI_ServiceResponse" in d:
                last = "gateway"; time.sleep(2 + i * 2); continue
            return d
        except Exception as e:
            last = type(e).__name__; time.sleep(2 + i * 2)
    raise RuntimeError(f"fail {last}")
key = load_key(); base = "https://apis.data.go.kr/1741000/general_restaurants/info"; N = 100
def page(p):
    q = urllib.parse.urlencode({"serviceKey": key, "pageNo": p, "numOfRows": N, "returnType": "json",
        "cond[OPN_ATMY_GRP_CD::EQ]": GU, "cond[SALS_STTS_CD::EQ]": "01"})
    b = get_json(base + "?" + q)["response"]["body"]
    return int(b["totalCount"]), (b.get("items") or {}).get("item") or []
total, rows = page(1)
with ThreadPoolExecutor(8) as ex:
    for _, items in ex.map(page, range(2, math.ceil(total / N) + 1)):
        rows += items
out = {"gu": GU, "api_total": total, "fetched": len(rows), "fetched_at": datetime.now(KST).strftime("%Y-%m-%d %H:%M"),
       "source": "https://www.data.go.kr/data/15154916/openapi.do", "raw": rows}
json.dump(out, open(os.path.join(HERE, "cache", f"licensed_{GU}.json"), "w", encoding="utf-8"), ensure_ascii=False)
print(GU, total, len(rows))
