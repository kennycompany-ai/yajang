// 미리 넣어 둔 야장 가게 (T-174) — 화면 표기는 「야장 신고 완료」·「야장 해요 · 신고 전」 (T-182, Kenny 지시)
// 데이터 = 관악구 남현동 실제 인허가 가게 16곳에 신고 상태·바깥 면적·날짜를 붙인 시연 자료(T-174). 설명 문구는 화면으로 보내지 않는다(_note 삭제).
import raw from "@/data/sample-filed-shops.json";

export type SampleShop = { shopId: string; name: string; lat: number; lon: number; outdoorArea: number; status: "filed" | "intent"; filedAt: string | null };
// 야장 정보(네모·원·바깥 구역)를 빼는 가게 (Kenny 지시 2026-12-19) — 바깥 구역이 엉뚱한 도로에 찍힘
// (신셰프양꼬치훠꿔전문점 앞 도로 = 참이맛감자탕 구역, 달빛 정원 건물 602-1 = 만경·삼동식당 구역). 가게 자체는 그대로.
const NO_YAJANG = new Set([
  "3200000-101-1996-04547", // 참이맛감자탕
  "3200000-101-1994-06874", // 만경
  "3200000-101-1993-03911", // 삼동식당
]);
export const SAMPLE_SHOPS = (raw as unknown as { shops: SampleShop[] }).shops.filter((s) => !NO_YAJANG.has(s.shopId));
export const SAMPLE_BY_ID = new Map(SAMPLE_SHOPS.map((s) => [s.shopId, s]));
