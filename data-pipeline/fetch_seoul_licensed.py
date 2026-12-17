#!/usr/bin/env python3
"""서울 열린데이터광장 「서울시 일반음식점 인허가 정보」(LOCALDATA_072404) 전체를 받아
시연 지역(법정동) 영업 중 가게만 cache/seoul_licensed.json 에 저장. 키는 출력·저장하지 않는다."""
import json, os, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
KST = timezone(timedelta(hours=9)); HERE = os.path.dirname(os.path.abspath(__file__))
DONGS = ["관악구 남현동", "성동구 성수동1가", "성동구 성수동2가", "중구 을지로3가", "중구 신당동"]
def key():
    for line in open(os.path.expanduser("~/.config/kenny/opendata.env"), encoding="utf-8"):
        if line.startswith("SEOUL_OPENAPI_KEY="): return line.split("=", 1)[1].strip().strip('"\'')
K = key(); SVC = "LOCALDATA_072404"; N = 1000
def page(i):
    s, e = i * N + 1, (i + 1) * N
    for t in range(6):
        try:
            with urllib.request.urlopen(f"http://openapi.seoul.go.kr:8088/{K}/json/{SVC}/{s}/{e}/", timeout=120) as r:
                d = json.loads(r.read().decode("utf-8"))[SVC]
            return d["list_total_count"], d["row"]
        except Exception:
            time.sleep(2 + t * 3)
    raise RuntimeError(f"page {i} failed")
total, first = page(0)
rows = list(first)
with ThreadPoolExecutor(6) as ex:
    for _, r in ex.map(page, range(1, (total + N - 1) // N)): rows += r
keep = [ {k: (v.strip() if isinstance(v, str) else v) for k, v in r.items()} for r in rows
         if r.get("TRDSTATENM", "").strip() == "영업/정상" and any(d in (r.get("SITEWHLADDR") or "") for d in DONGS)]
for r in keep: r.pop("SITETEL", None)   # 공개 레포: 전화번호는 보관하지 않는다
out = {"source": "https://data.seoul.go.kr/dataList/OA-16094/S/1/datasetView.do", "service": SVC,
       "api_total": total, "received": len(rows), "kept": len(keep), "dongs": DONGS,
       "fetched_at": datetime.now(KST).strftime("%Y-%m-%d %H:%M"), "raw": keep}
json.dump(out, open(os.path.join(HERE, "cache", "seoul_licensed.json"), "w", encoding="utf-8"), ensure_ascii=False)
print(total, len(rows), len(keep))
