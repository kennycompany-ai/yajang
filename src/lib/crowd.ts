// 서울 실시간 도시데이터(citydata) — 인구 혼잡도·인구 예측 곡선·업종 결제 단계·미세먼지. 서버 전용, 5분 캐시.
// 장소 = citydata 주요 121곳 (src/data/citydata-places.json — 출처는 파일 안 source). 가게에서 가장 가까운 장소를 쓰고,
// 그 장소가 PLACE_MAX_KM(1.5km) 보다 멀면 null(「이 동네는 준비 중」).
//
// 밤 골목 활기 (T-136 §0 공식 — 본선/기획/T136-밤골목활기지수.md):
//   활기 = 기반 B × K시간대
//   B = 100 × (0.8 × 결제 위치 + 0.2 × 혼잡 위치)   ← 결제 단계가 없으면 100 × 혼잡 위치 (화면에 그렇게 적음)
//   단계 → 위치: 한산한·여유 0.15 / 보통 0.45 / 바쁜·약간 붐빔 0.75 / 분주한·붐빔 0.95 (서울시 공식 구간 중간값)
//   결제 위치 = 음식 업종 결제 단계를 가맹점 수(RSB_MCT_CNT)로 가중 평균. MVP 는 30분 평균 대신 「지금 값」
//   K시간대 = 장소에서 가장 가까운 상권의 21~24시 음식 매출 비중 ÷ 서울 상권 중앙값 13.5%
//     비중은 json 의 night(%, 상권분석서비스 VwsmTrdarSelngQq 최근 분기 외식업 CS1*). 그 상권이 TRDAR_MAX_KM(1km)
//     보다 멀면(공원 등 5곳) K 를 쓰지 않고 활기는 「준비 중」. 예: 사당역 → 사당1동먹자골목 29.3% → K 2.17
//   표시: 100 이상 「평소보다 활기」 / 60~99 「평소 수준」 / 60 미만 「조용」 — 숫자는 보이지 않는다
export type Crowd = {
  area: string; code: string; place: string; m: number;
  street: { name: string; night: number; slots: number[]; k: number | null; quarter: string }; time: string; lvl: string;
  min: number; max: number;
  fcst: { t: string; lvl: string; min: number; max: number }[];
  pm25: string | null; pm10: string | null; airTime: string | null;
  vital: { level: "평소보다 활기" | "평소 수준" | "조용"; v: number; payLvl: "한산한" | "보통" | "바쁜" | "분주한" | null; payOnly: boolean; noPay: boolean; time: string } | null;
};

import placeData from "@/data/citydata-places.json";

/** 가게 ↔ citydata 장소 최대 거리 (이보다 멀면 「이 동네는 준비 중」) */
export const PLACE_MAX_KM = 1.5;
/** 장소 ↔ K시간대 상권 최대 거리 (이보다 멀면 K 없음) */
export const TRDAR_MAX_KM = 1;
/** T-136 기준값 — 서울 상권 21~24시 음식 매출 비중 중앙값 (%) */
export const NIGHT_MEDIAN = 13.5;

export type Place = { code: string; name: string; lat: number; lon: number; trdarNm: string; trdarKm: number; night: number; trdar: string; slots: number[] };
/** slots 6칸의 이름 (상권분석서비스 시간대 구간) */
export const SLOT_NAMES = ["00~06", "06~11", "11~14", "14~17", "17~21", "21~24"];
export const PLACES: Place[] = placeData.places;
/** 같은 분기 서울 상권 21~24시 외식 비중 중앙값(%) — json 을 만들 때 외식 매출이 있는 상권 전체로 계산 */
export const SEOUL_NIGHT_MEDIAN: number = placeData.seoulMedian;
export const PLACE_QUARTER: string = placeData.quarter;
export const kNightOf = (p: Place) => (p.trdarKm <= TRDAR_MAX_KM ? p.night / NIGHT_MEDIAN : null);

const POS: Record<string, number> = { 한산한: 0.15, 여유: 0.15, 보통: 0.45, 바쁜: 0.75, "약간 붐빔": 0.75, 분주한: 0.95, 붐빔: 0.95 };

/** 가게에서 PLACE_MAX_KM 안의 가장 가까운 장소 (없으면 null). m = 직선거리 미터 */
export function nearestPlace(lat: number, lon: number) {
  const km = (p: { lat: number; lon: number }) => Math.hypot((p.lat - lat) * 111, (p.lon - lon) * 88.2);
  let best: Place | null = null;
  for (const p of PLACES) if (!best || km(p) < km(best)) best = p;
  return best && km(best) <= PLACE_MAX_KM ? { ...best, m: Math.round(km(best) * 1000) } : null;
}

/** 거리 표시 — 100m 단위 반올림, 100m 미만은 「바로 앞」 */
export const distText = (m: number) => (m < 100 ? "바로 앞" : `${Math.round(m / 100) * 100}m`);

/** 활기 3단계 — 공식은 위 주석 */
export function vitalOf(pplLvl: string, pay: { lvl: string; n: number }[], k: number) {
  const ppl = POS[pplLvl];
  if (ppl == null) return null;
  const w = pay.filter((x) => POS[x.lvl] != null && x.n > 0);
  const tot = w.reduce((a, x) => a + x.n, 0);
  const payPos = tot ? w.reduce((a, x) => a + POS[x.lvl] * x.n, 0) / tot : null;
  const b = 100 * (payPos == null ? ppl : 0.8 * payPos + 0.2 * ppl);
  const v = b * k;
  const payLvl = payPos == null ? null : (["한산한", "보통", "바쁜", "분주한"] as const)[[0.15, 0.45, 0.75, 0.95].reduce((bi, x, i, arr) => (Math.abs(x - payPos) < Math.abs(arr[bi] - payPos) ? i : bi), 0)];
  return { payLvl, v: Math.round(v), level: (v >= 100 ? "평소보다 활기" : v >= 60 ? "평소 수준" : "조용") as "평소보다 활기" | "평소 수준" | "조용", noPay: payPos == null, payOnly: false };
}

export async function crowdOf(lat: number, lon: number): Promise<Crowd | null> {
  const key = process.env.SEOUL_OPENAPI_KEY;
  const p = nearestPlace(lat, lon);
  if (!key || !p) return null;
  try {
    const res = await fetch(`http://openapi.seoul.go.kr:8088/${key}/json/citydata/1/5/${p.code}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(6000) });
    const j = await res.json();
    const c = j?.CITYDATA;
    const pp = c?.LIVE_PPLTN_STTS?.[0];
    if (!pp) return null;
    const fcst = (Array.isArray(pp.FCST_PPLTN) ? pp.FCST_PPLTN : []).map((f: Record<string, string>) => ({
      t: String(f.FCST_TIME ?? "").slice(11, 13), lvl: String(f.FCST_CONGEST_LVL ?? ""), min: Number(f.FCST_PPLTN_MIN), max: Number(f.FCST_PPLTN_MAX),
    })).filter((f: { t: string; min: number }) => f.t && Number.isFinite(f.min));
    const w = c?.WEATHER_STTS?.[0];
    const cm = c?.LIVE_CMRCL_STTS;
    const rsb: Record<string, unknown>[] = Array.isArray(cm?.CMRCL_RSB) ? cm.CMRCL_RSB : [];
    const food = rsb.filter((r) => String(r.RSB_LRG_CTGR ?? "").includes("음식")).map((r) => ({ lvl: String(r.RSB_PAYMENT_LVL ?? ""), n: Number(r.RSB_MCT_CNT) || 0 }));
    const k = kNightOf(p);
    const v = k == null ? null : vitalOf(String(pp.AREA_CONGEST_LVL), food, k);
    const ct = String(cm?.CMRCL_TIME ?? "");
    return {
      area: String(pp.AREA_NM), code: p.code, place: p.name, m: p.m,
      street: { name: p.trdarNm, night: p.night, slots: p.slots, k, quarter: placeData.quarter }, time: String(pp.PPLTN_TIME), lvl: String(pp.AREA_CONGEST_LVL),
      min: Number(pp.AREA_PPLTN_MIN), max: Number(pp.AREA_PPLTN_MAX), fcst,
      pm25: w?.PM25_INDEX ? String(w.PM25_INDEX) : null, pm10: w?.PM10_INDEX ? String(w.PM10_INDEX) : null, airTime: w?.WEATHER_TIME ? String(w.WEATHER_TIME) : null,
      vital: v ? { ...v, time: ct ? `${ct.slice(4, 6)}-${ct.slice(6, 8)} ${ct.slice(9, 11)}:${ct.slice(11, 13)}` : String(pp.PPLTN_TIME) } : null,
    };
  } catch {
    return null;
  }
}
