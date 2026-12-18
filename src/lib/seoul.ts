// 서울 전체 지도 판정 상태 — 구별 옥외영업 조례 유형(data-pipeline/build_seoul_shops.py ORD)과 맞춘다.
export type SeoulStatus = "limit23" | "limit22" | "free" | "disc" | "plan" | "none" | "unknown";

export const SEOUL_STATUS: Record<SeoulStatus, { label: string; color: string }> = {
  limit23: { label: "조례상 밤 11시~아침 7시 바깥 영업 금지", color: "#e4572e" },
  limit22: { label: "조례상 밤 10시~아침 6시 바깥 영업 금지", color: "#a4161a" },
  free: { label: "조례 있음 · 이 자리는 시간 제한 없음", color: "#2a9d8f" },
  disc: { label: "민원 많으면 구청이 시간 제한 가능", color: "#f3a712" },
  plan: { label: "조례 제정 예고 중 (성동구)", color: "#9b5de5" },
  none: { label: "확인된 구 조례 없음 · 신고·사용권한 확인 필요", color: "#5b84b1" },
  unknown: { label: "용도지역 확인 필요", color: "#8d99ae" },
};

export const ORD_TYPE: Record<string, { label: string; color: string }> = {
  auto: { label: "주거지역 자동 금지 조례", color: "#f2a99a" },
  disc: { label: "민원 시 제한 조례", color: "#f6d38a" },
  plan: { label: "조례 제정 예고 중", color: "#d2b6f2" },
  none: { label: "옥외영업 조례 없음", color: "#ebe8e1" },
};

/** 판정 큰 줄 + 근거 한 줄 */
export function seoulVerdict(st: SeoulStatus, guName: string, ordLabel: string | undefined, zones: string) {
  const z = zones || "용도지역 정보 없음";
  switch (st) {
    case "limit23": return { head: "조례상 밤 11시 ~ 아침 7시 바깥 영업 금지", basis: `${guName} 조례 — 가게 자리 용도지역 ${z}(일반주거지역)에 적용` };
    case "limit22": return { head: "조례상 밤 10시 ~ 아침 6시 바깥 영업 금지", basis: `${guName} 조례 — 가게 자리 용도지역 ${z}(전용주거지역)에 적용` };
    case "free": return { head: "조례상 바깥 영업 시간 제한 없음", basis: `${guName} 조례(${ordLabel}) — 이 자리(${z})는 대상 아님` };
    case "disc": return { head: "평소엔 시간 제한 없음 · 민원이 많으면 구청이 제한할 수 있음", basis: `${guName} 조례 — ${ordLabel}` };
    case "plan": return { head: "지금은 조례상 시간 제한 없음 · 성동구 조례 제정 예고 중", basis: `${ordLabel}. 확정되면 민원 많은 곳은 밤 11시~아침 7시 제한될 수 있음` };
    case "none": return { head: "확인된 구 옥외영업 조례 없음", basis: `${guName}는 옥외영업 조례를 찾지 못함 (법제처 자치법규 검색, 2026-12-17) — 시간 규칙 대신 남은 확인: ② 영업장 면적 변경신고 · ③ 바깥 자리 땅 주인(사용권한)` };
    default: return { head: "확인 필요", basis: `${guName} 조례는 용도지역에 따라 다른데, 이 자리의 용도지역을 찾지 못함 — 구청 확인 필요` };
  }
}

/** 확인서 도장 — [글자, 주홍(금지)인가]. 제한 없음·조례 없음은 도장 없음 (REQ-D02) */
export function sealOf(st: SeoulStatus): [string, boolean] | null {
  if (st === "limit23" || st === "limit22") return ["조례상", true];
  if (st === "disc") return ["재량", false];
  if (st === "plan") return ["예고", false];
  if (st === "unknown") return ["확인 필요", false];
  return null;
}
