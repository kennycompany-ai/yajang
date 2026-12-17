import { data } from "./shops";

export type CityNow = {
  live: boolean; // true = 방금 서울 열린데이터광장에서 받음, false = 저장된 마지막 값
  area: string;
  time: string; // 관측 기준 시각
  lvl: string;
  min: number;
  max: number;
  note?: string;
};

/** 서울시 실시간 도시데이터(인구) 「사당역」 POI029 — 5분 캐시, 실패 시 저장값 + 실패 표시 */
export async function sadangNow(): Promise<CityNow> {
  const saved = data.citydata;
  const fallback = (note: string): CityNow => ({
    live: false, area: saved.area, time: saved.time, lvl: saved.lvl, min: saved.min, max: saved.max, note,
  });
  const key = process.env.SEOUL_OPENAPI_KEY;
  if (!key) return fallback("인증키 미설정 — 저장된 값");
  try {
    const res = await fetch(`http://openapi.seoul.go.kr:8088/${key}/json/citydata_ppltn/1/5/POI029`, {
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(4000),
    });
    const j = await res.json();
    const c = j?.["SeoulRtd.citydata_ppltn"]?.[0];
    if (!c) return fallback("지금 조회 실패 — 저장된 값");
    return {
      live: true, area: c.AREA_NM, time: c.PPLTN_TIME, lvl: c.AREA_CONGEST_LVL,
      min: Number(c.AREA_PPLTN_MIN), max: Number(c.AREA_PPLTN_MAX),
    };
  } catch {
    return fallback("지금 조회 실패 — 저장된 값");
  }
}
