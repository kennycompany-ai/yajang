// 서울 실시간 도시데이터(citydata) — 인구 혼잡도·인구 예측 곡선·업종 결제 단계·미세먼지. 서버 전용, 5분 캐시.
// 장소 좌표 목록이 레포에 「사당역(POI029)」뿐이라 관악구 남현동 근처 가게만 채운다. 그 밖은 null(「이 동네는 준비 중」).
//
// 밤 골목 활기 (T-136 §0 공식 — 본선/기획/T136-밤골목활기지수.md):
//   활기 = 기반 B × K시간대
//   B = 100 × (0.8 × 결제 위치 + 0.2 × 혼잡 위치)   ← 결제 단계가 없으면 100 × 혼잡 위치 (화면에 그렇게 적음)
//   단계 → 위치: 한산한·여유 0.15 / 보통 0.45 / 바쁜·약간 붐빔 0.75 / 분주한·붐빔 0.95 (서울시 공식 구간 중간값)
//   결제 위치 = 음식 업종 결제 단계를 가맹점 수(RSB_MCT_CNT)로 가중 평균. MVP 는 30분 평균 대신 「지금 값」
//   K시간대 = 이 골목 21~24시 음식 매출 비중 ÷ 서울 상권 중앙값 13.5%
//     사당 = (사당역 4번 11.6% + 사당1동 먹자골목 32.9%) ÷ 2 ÷ 13.5% = 1.65 (T-136 §5, 상권 추정매출 최근 분기)
//   표시: 100 이상 「평소보다 활기」 / 60~99 「평소 수준」 / 60 미만 「조용」 — 숫자는 보이지 않는다
export type Crowd = {
  area: string; code: string; time: string; lvl: string;
  min: number; max: number;
  fcst: { t: string; lvl: string; min: number; max: number }[];
  pm25: string | null; pm10: string | null; airTime: string | null;
  vital: { level: "평소보다 활기" | "평소 수준" | "조용"; payOnly: boolean; noPay: boolean; time: string } | null;
};

export const PLACES = [{ code: "POI029", name: "사당역", lat: 37.47653, lon: 126.98163, kNight: 1.65 }];

const POS: Record<string, number> = { 한산한: 0.15, 여유: 0.15, 보통: 0.45, 바쁜: 0.75, "약간 붐빔": 0.75, 분주한: 0.95, 붐빔: 0.95 };

/** 가게에서 1.5km 안의 가장 가까운 장소 (없으면 null) */
export function nearestPlace(lat: number, lon: number) {
  const km = (p: { lat: number; lon: number }) => Math.hypot((p.lat - lat) * 111, (p.lon - lon) * 88.2);
  const best = [...PLACES].sort((a, b) => km(a) - km(b))[0];
  return best && km(best) <= 1.5 ? { ...best, km: km(best) } : null;
}

/** 활기 3단계 — 공식은 위 주석 */
export function vitalOf(pplLvl: string, pay: { lvl: string; n: number }[], k: number) {
  const ppl = POS[pplLvl];
  if (ppl == null) return null;
  const w = pay.filter((x) => POS[x.lvl] != null && x.n > 0);
  const tot = w.reduce((a, x) => a + x.n, 0);
  const payPos = tot ? w.reduce((a, x) => a + POS[x.lvl] * x.n, 0) / tot : null;
  const b = 100 * (payPos == null ? ppl : 0.8 * payPos + 0.2 * ppl);
  const v = b * k;
  return { level: (v >= 100 ? "평소보다 활기" : v >= 60 ? "평소 수준" : "조용") as "평소보다 활기" | "평소 수준" | "조용", noPay: payPos == null, payOnly: false };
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
    const v = vitalOf(String(pp.AREA_CONGEST_LVL), food, p.kNight);
    const ct = String(cm?.CMRCL_TIME ?? "");
    return {
      area: String(pp.AREA_NM), code: p.code, time: String(pp.PPLTN_TIME), lvl: String(pp.AREA_CONGEST_LVL),
      min: Number(pp.AREA_PPLTN_MIN), max: Number(pp.AREA_PPLTN_MAX), fcst,
      pm25: w?.PM25_INDEX ? String(w.PM25_INDEX) : null, pm10: w?.PM10_INDEX ? String(w.PM10_INDEX) : null, airTime: w?.WEATHER_TIME ? String(w.WEATHER_TIME) : null,
      vital: v ? { ...v, time: ct ? `${ct.slice(4, 6)}-${ct.slice(6, 8)} ${ct.slice(9, 11)}:${ct.slice(11, 13)}` : String(pp.PPLTN_TIME) } : null,
    };
  } catch {
    return null;
  }
}
