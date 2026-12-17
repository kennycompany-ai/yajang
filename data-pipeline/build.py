#!/usr/bin/env python3
"""캐시(인허가·용도지역·조례 원문) → site/data/snapshot.json. 키 없음(캐시만 읽음)."""
import json, os, re, html
from datetime import datetime, timezone, timedelta
from pyproj import Transformer
KST = timezone(timedelta(hours=9)); HERE = os.path.dirname(os.path.abspath(__file__))
LAW = os.path.join(HERE, "..", "src", "law", "ordin-2252284.xml")
lic = json.load(open(os.path.join(HERE, "cache", "licensed_3200000.json"), encoding="utf-8"))
zp = os.path.join(HERE, "cache", "zoning.json")
zon = json.load(open(zp, encoding="utf-8")) if os.path.exists(zp) else None
TF = Transformer.from_crs("EPSG:5174", "EPSG:4326", always_xy=True)

t = open(LAW, encoding="utf-8").read()
def cd(s): return re.sub(r"<!\[CDATA\[|\]\]>", "", s).strip()
arts = {}
for m in re.finditer(r"<조문번호>(\d+)</조문번호>.*?<조내용>(.*?)</조내용>", t, re.S):
    arts[int(m.group(1)[:4])] = cd(m.group(2))
ordin = {"name": cd(re.search(r"<자치법규명>(.*?)</자치법규명>", t, re.S).group(1)),
         "promulgated": "2025-04-17", "no": "조례 제1799호", "dept": "관악구 위생과",
         "mst": "2029999", "url": "https://www.law.go.kr/자치법규/서울특별시관악구식품접객업옥외영업에관한조례",
         "art4": arts[4], "art5": arts[5], "art6": arts[6], "art2": arts[2]}
RULE43 = ("제43조(신고사항의 변경) ① … 2. 건물 외부에 영업장과 연접하는 외부장소를 영업장으로 사용하기 위하여 영 제26조제4호의 "
          "영업장 면적을 변경하려는 경우: 사용하려는 장소에 대한 정당한 사용 권한이 있음을 증명하는 서류")
RULE43_HEAD = "변경신고를 하려는 자는 별지 제41호서식의 영업신고사항 변경신고서에 … 서류를 첨부하여 변경한 날부터 7일 이내에 신고관청에 제출해야 한다."

def jibun(addr):
    m = re.search(r"남현동\s+(산\s*)?(\d+)(?:-(\d+))?", addr or "")
    return None if not m else "-".join(("1" if m.group(1) else "0", m.group(2).zfill(4), (m.group(3) or "0").zfill(4)))

shops = []
for r in lic["raw"]:
    if "남현동" not in (r.get("LOTNO_ADDR") or ""): continue
    if r.get("DTL_SALS_STTS_NM") != "영업": continue
    try: x, y = float(r["CRD_INFO_X"]), float(r["CRD_INFO_Y"])
    except (TypeError, ValueError): continue
    lon, lat = TF.transform(x, y)
    surr = (r.get("BIZPLC_SURRND_SE_NM") or "").strip()
    zl = None
    if zon is not None:
        items = zon["by_jibun"].get(jibun(r["LOTNO_ADDR"]) or "", None)
        if items is not None:
            zl = sorted({i["nm"].strip() for i in items if i.get("gb") == "1" and i.get("nm")})
    if zl and any("전용주거" in z for z in zl): st, src = "limit22", "zone"
    elif zl and any("일반주거" in z for z in zl): st, src = "limit23", "zone"
    elif zl: st, src = "free", "zone"
    elif surr in ("주택가주변", "아파트지역"): st, src = "limit23est", "surr"
    else: st, src = "unknown", "none"
    shops.append({"id": r["MNG_NO"], "name": r["BPLC_NM"].strip(), "biz": (r.get("SNTTN_BZSTAT_NM") or r.get("BZSTAT_SE_NM") or "").strip(),
                  "addr": (r.get("ROAD_NM_ADDR") or r.get("LOTNO_ADDR") or "").strip(), "jibun": r["LOTNO_ADDR"].strip(),
                  "lon": round(lon, 6), "lat": round(lat, 6), "scl": r.get("FCLT_TOTAL_SCL"), "surr": surr,
                  "bldg": (r.get("BLDG_PSN_SE_NM") or "").strip(), "zones": zl or [], "st": st, "src": src,
                  "lic_ymd": r.get("LCPMT_YMD")})
shops.sort(key=lambda s: s["name"])
from collections import Counter
cnt = Counter(s["st"] for s in shops)
snap = {"built_at": datetime.now(KST).strftime("%Y-%m-%d %H:%M"), "area": {
            "name": "사당오락달빛야장 상권 (관악구 남현동)", "gu": "관악구", "dong": "남현동",
            "why": "2026-09 서울시 「서울 달빛야장」 1기 6개 상권 중 하나 — 관악구는 옥외영업 조례(2025-04-17)가 있는 자치구",
            "center": [37.4766, 126.9816]},
        "ordin": ordin, "rule43": RULE43, "rule43_head": RULE43_HEAD,
        "counts": dict(cnt), "total": len(shops), "shops": shops,
        "sources": [
          {"name": "행정안전부_식품_일반음식점 조회서비스", "org": "행정안전부 (공공데이터포털 data.go.kr)", "url": lic["source"],
           "at": lic["fetched_at"], "n": f"관악구 영업 중 {lic['api_total']:,}건 수신 → 남현동 {len(shops)}곳",
           "note": "같은 원천(지방행정 인허가)이 서울 열린데이터광장 「서울시 일반음식점 인허가 정보」(LOCALDATA_072404)로도 제공됨 — 가게 목록은 data.go.kr 에서 받음"},
          {"name": "국토교통부_건축HUB_건축물대장정보 서비스 (지역지구구역 getBrJijiguInfo)", "org": "국토교통부 (공공데이터포털 data.go.kr)",
           "url": zon["source"] if zon else "", "at": zon["fetched_at"] if zon else "미수집",
           "n": f"남현동 지번 {len(zon['by_jibun'])}개 조회" if zon else "-"},
          {"name": ordin["name"], "org": "국가법령정보센터 law.go.kr (Open API)", "url": ordin["url"], "at": "2026-12-07 21:05", "n": "제1~6조 원문"},
          {"name": "식품위생법 시행규칙 (2026-09-01 시행)", "org": "국가법령정보센터 law.go.kr (Open API)", "url": "https://www.law.go.kr/법령/식품위생법시행규칙", "at": "2026-12-07 21:06", "n": "제42조①13호·제43조①2호"}]}
cdp = os.path.join(HERE, "cache", "seoul_citydata_sadang.json")
if os.path.exists(cdp):
    c = json.load(open(cdp, encoding="utf-8"))["SeoulRtd.citydata_ppltn"][0]
    snap["citydata"] = {"area": c["AREA_NM"], "code": c["AREA_CD"], "time": c["PPLTN_TIME"], "lvl": c["AREA_CONGEST_LVL"],
        "min": int(c["AREA_PPLTN_MIN"]), "max": int(c["AREA_PPLTN_MAX"]),
        "fcst": [{"t": f["FCST_TIME"][11:16], "lvl": f["FCST_CONGEST_LVL"], "min": int(f["FCST_PPLTN_MIN"]), "max": int(f["FCST_PPLTN_MAX"])} for f in c.get("FCST_PPLTN") or []]}
    snap["sources"].insert(0, {"name": "서울시 실시간 도시데이터 — 인구(citydata_ppltn) 「사당역」(POI029)", "org": "서울특별시 (서울 열린데이터광장 OpenAPI)",
        "url": "https://data.seoul.go.kr/dataList/OA-21778/A/1/datasetView.do", "at": c["PPLTN_TIME"] + " 기준 (2026-12-07 22:38 수집)",
        "n": f"현재 인구 {int(c['AREA_PPLTN_MIN']):,}~{int(c['AREA_PPLTN_MAX']):,}명 · 12시간 예측 {len(c.get('FCST_PPLTN') or [])}개"})
spp = os.path.join(HERE, "cache", "spop_namhyeon_20260731.json")
if os.path.exists(spp):
    sp = json.load(open(spp, encoding="utf-8"))
    snap["spop"] = sp
    snap["sources"].insert(1, {"name": "행정동별 서울생활인구(내국인) SPOP_LOCAL_RESD_DONG — 관악구 남현동(11620630)", "org": "서울특별시 (서울 열린데이터광장 OpenAPI)",
        "url": "https://data.seoul.go.kr/dataList/OA-14991/S/1/datasetView.do", "at": sp["date"] + "(금) 기준 · 2026-12-07 수집",
        "n": "시간대 24개 (21시 23,448명 · 14시 19,094명)"})
os.makedirs(os.path.join(HERE, "site", "data"), exist_ok=True)
json.dump(snap, open(os.path.join(HERE, "site", "data", "snapshot.json"), "w", encoding="utf-8"), ensure_ascii=False)
print(len(shops), dict(cnt), "zoning" if zon else "NO-ZONING")
