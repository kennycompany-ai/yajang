#!/usr/bin/env python3
"""서울 열린데이터광장 일반음식점(LOCALDATA_072404)·휴게음식점(LOCALDATA_072405) 인허가 전체 → 영업 중만
cache/seoul_shops_all.json. 키는 출력·저장하지 않는다. 전화번호 등 연락처는 보관하지 않는다."""
import json, os, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
KST = timezone(timedelta(hours=9)); HERE = os.path.dirname(os.path.abspath(__file__))
def key():
    for line in open(os.path.expanduser("~/.config/kenny/opendata.env"), encoding="utf-8"):
        if line.startswith("SEOUL_OPENAPI_KEY="): return line.split("=", 1)[1].strip().strip('"\'')
K = key(); N = 1000
KEEP = ("MGTNO", "BPLCNM", "UPTAENM", "SITEWHLADDR", "RDNWHLADDR", "X", "Y", "FACILTOTSCP", "SITEAREA", "APVPERMYMD")
SVCS = {"LOCALDATA_072404": ("일반음식점", "https://data.seoul.go.kr/dataList/OA-16094/S/1/datasetView.do"),
        "LOCALDATA_072405": ("휴게음식점", "https://data.seoul.go.kr/dataList/OA-16095/S/1/datasetView.do")}
def page(svc, i):
    s, e = i * N + 1, (i + 1) * N
    for t in range(6):
        try:
            with urllib.request.urlopen(f"http://openapi.seoul.go.kr:8088/{K}/json/{svc}/{s}/{e}/", timeout=120) as r:
                d = json.loads(r.read().decode("utf-8"))[svc]
            return d["list_total_count"], d["row"]
        except Exception:
            time.sleep(2 + t * 3)
    raise RuntimeError(f"{svc} page {i} failed")
out = {"fetched_at": datetime.now(KST).strftime("%Y-%m-%d %H:%M"), "services": {}, "rows": []}
for svc, (kind, url) in SVCS.items():
    total, first = page(svc, 0); rows = list(first)
    with ThreadPoolExecutor(6) as ex:
        for _, r in ex.map(lambda i: page(svc, i), range(1, (total + N - 1) // N)): rows += r
    keep = [{k: (r.get(k) or "").strip() for k in KEEP} | {"kind": kind} for r in rows if (r.get("TRDSTATENM") or "").strip() == "영업/정상"]
    out["services"][svc] = {"kind": kind, "url": url, "api_total": total, "received": len(rows), "open": len(keep)}
    out["rows"] += keep; print(svc, total, len(rows), len(keep), flush=True)
json.dump(out, open(os.path.join(HERE, "cache", "seoul_shops_all.json"), "w", encoding="utf-8"), ensure_ascii=False)
