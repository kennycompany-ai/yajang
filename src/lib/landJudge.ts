// 도로점용 허가가 필요한지 자동 판정 (T-201) — 서버 전용.
// 근거: 남현동 = 보유 토지소유공간정보(가게 필지 지목·맞닿은 도로 필지·소유 구분) + 도시계획 도로(frontOf/frontCheck).
// 그 밖 = 지적도 자료를 아직 붙이지 못해 판정하지 않는다(브이월드 데이터 API 키 미발급). 단정하지 않고 「지도 자료로 보면」.
import { frontCheck, frontOf } from "./roadfront";
import type { AnyShop } from "./shops";

export type LandVerdict = { verdict: "road" | "private" | "unknown"; reason: string; src: string[] };

export function judgeLand(s: AnyShop): LandVerdict {
  const land = s.land;
  if (!s.pilot || !land) return { verdict: "unknown", reason: "이 동네는 지도 자료가 아직 부족해요. 구청에 물어보세요.", src: [] };
  const fc = frontCheck(frontOf(s.lon, s.lat));
  const road = land.roads[0];
  if (road && fc.ok) {
    return { verdict: "road", reason: `지도 자료로 보면 가게 앞이 도로(지번 ${road.jibun} · ${road.own})예요.`, src: ["land_owner", "upis_road"] };
  }
  if (road && !fc.ok) {
    return { verdict: "unknown", reason: `지적도엔 도로 필지(${road.jibun})가 맞닿아 있지만 도로 모양 자료와 어긋나요. 구청에 물어보세요.`, src: ["land_owner"] };
  }
  if (!road && land.jimok === "대") {
    return { verdict: "private", reason: `지도 자료로 보면 가게 앞이 건물 땅(지목 대 · ${land.own})이에요. 대신 땅 주인 허락 서류가 필요해요.`, src: ["land_owner"] };
  }
  return { verdict: "unknown", reason: "지도 자료가 부족해요. 구청에 물어보세요.", src: [] };
}
